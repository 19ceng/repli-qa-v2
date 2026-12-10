#!/usr/bin/env python3
"""
Damıtma (distillation) betiği: tools/catalog_seed.json -> catalog.json + tools/distill_report.md

Her klip için:
  1. yt-dlp ile YouTube'da 'search' sorgularını arar (video indirmez, yalnızca metadata).
  2. youtube-transcript-api ile adayların Türkçe transkriptini (otomatik altyazı dahil) çeker.
  3. 'anchors' kelimelerinin en yoğun geçtiği 15-55 sn'lik pencereyi bulur.
  4. Resmî kanallara (Kızılay, Sağlık Bakanlığı, 112, hastane, üniversite) bonus puan verir.
  5. En iyi (video, başlangıç, bitiş, transkript) üçlüsünü catalog.json'a yazar; verified=false.

Kurulum ve çalıştırma (bilgisayarınızda, klasörün içinde):
  pip install yt-dlp youtube-transcript-api
  python tools/distill.py                 # tümünü damıt
  python tools/distill.py --only YANIK    # tek klibi yeniden damıt

Sonra: tools/distill_report.md'deki linklere tıklayıp her klibi izleyin; doğruysa
catalog.json'da "verified": true yapın, değilse seed'e "override" ekleyip tekrar çalıştırın.
Bu betik soru anında DEĞİL, çevrimdışı ve bir kez çalışır (ödev kuralı 1: katalog hazırlığında AI/araç serbest).
"""
import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "tools" / "catalog_seed.json"
OUT = ROOT / "catalog.json"
REPORT = ROOT / "tools" / "distill_report.md"
CACHE = ROOT / "tools" / "cache"

OFFICIAL = re.compile(r"k[ıi]z[ıi]lay|sa[gğ]l[ıi]k bakanl|112|hastane|[üu]niversite|t[ıi]p fak|il sa[gğ]l[ıi]k|afad|ilk ?yard[ıi]m", re.I)
MIN_LEN, MAX_LEN, TARGET = 15, 55, 40

TR = str.maketrans("ıİşŞğĞüÜöÖçÇâîû", "iisSgGuUoOcCaiu")


def norm(s: str) -> str:
    s = s.translate(TR).lower()
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9 ]+", " ", s)


def search(query: str, n: int = 6):
    from yt_dlp import YoutubeDL
    opts = {"quiet": True, "skip_download": True, "extract_flat": True, "noplaylist": True}
    with YoutubeDL(opts) as ydl:
        info = ydl.extract_info(f"ytsearch{n}:{query}", download=False)
    out = []
    for e in info.get("entries", []) or []:
        if not e or not e.get("id"):
            continue
        out.append({
            "video_id": e["id"],
            "title": e.get("title") or "",
            "channel": e.get("channel") or e.get("uploader") or "",
            "duration": e.get("duration") or 0,
        })
    return out


def transcript(video_id: str):
    CACHE.mkdir(parents=True, exist_ok=True)
    cf = CACHE / f"{video_id}.json"
    if cf.exists():
        return json.loads(cf.read_text(encoding="utf-8"))
    from youtube_transcript_api import YouTubeTranscriptApi
    try:
        api = YouTubeTranscriptApi()
        if hasattr(api, "fetch"):  # v1.x
            fetched = api.fetch(video_id, languages=["tr"])
            segs = [{"text": s.text, "start": s.start, "duration": s.duration} for s in fetched]
        else:  # eski sürüm
            segs = YouTubeTranscriptApi.get_transcript(video_id, languages=["tr"])
    except Exception as ex:  # altyazı yok / kapalı
        segs = {"error": type(ex).__name__}
    cf.write_text(json.dumps(segs, ensure_ascii=False), encoding="utf-8")
    return segs


def best_window(segs, anchors):
    """En çok anchor kelimesi geçen ~TARGET sn'lik pencere."""
    a = [norm(x).strip() for x in anchors if x.strip()]
    best = None
    for i, s in enumerate(segs):
        start = s["start"]
        texts, end, j = [], start, i
        while j < len(segs) and segs[j]["start"] - start < TARGET:
            texts.append(segs[j]["text"])
            end = segs[j]["start"] + segs[j].get("duration", 2)
            j += 1
        words = norm(" ".join(texts)).split()
        hits = sum(1 for k in a for w in words if w.startswith(k.split()[0]))
        distinct = sum(1 for k in a if any(w.startswith(k.split()[0]) for w in words))
        score = distinct * 3 + min(hits, 12)
        if best is None or score > best["score"]:
            best = {"score": score, "distinct": distinct, "start": start, "end": end, "text": " ".join(texts)}
    if not best:
        return None
    s = max(0, int(best["start"]) - 1)
    e = int(round(best["end"])) + 1
    e = min(max(e, s + MIN_LEN), s + MAX_LEN)
    best.update(start_s=s, end_s=e)
    return best


def distill_clip(seed):
    cands, seen = [], set()
    for q in seed.get("search", []):
        try:
            for c in search(q):
                if c["video_id"] not in seen and (not c["duration"] or 25 <= c["duration"] <= 3600):
                    seen.add(c["video_id"]); cands.append(c)
        except Exception as ex:
            print(f"  ! arama hatası ({q}): {ex}", file=sys.stderr)
    scored = []
    for c in cands[:8]:
        segs = transcript(c["video_id"])
        if isinstance(segs, dict) or not segs:
            scored.append({**c, "score": -1, "note": f"transkript yok ({segs.get('error') if isinstance(segs, dict) else 'boş'})"})
            continue
        w = best_window(segs, seed.get("anchors", []))
        bonus = 4 if OFFICIAL.search(c["channel"] + " " + c["title"]) else 0
        short_bonus = 2 if c["duration"] and c["duration"] <= 600 else 0
        scored.append({**c, **w, "score": w["score"] + bonus + short_bonus, "official": bool(bonus)})
    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored


def main():
    for st in (sys.stdout, sys.stderr):  # Windows konsolu (cp1254) için
        try: st.reconfigure(encoding="utf-8")
        except Exception: pass
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*", help="yalnızca bu clip_id'leri yeniden damıt")
    args = ap.parse_args()

    seed = json.loads(SEED.read_text(encoding="utf-8"))["clips"]
    existing = {c["clip_id"]: c for c in json.loads(OUT.read_text(encoding="utf-8"))} if OUT.exists() else {}
    catalog, report = [], ["# Damıtma raporu (tools/distill.py)", "",
                           "Her klibi linkten izleyin. Doğruysa catalog.json'da `verified: true` yapın; yanlışsa seed'e `override` ekleyin.", ""]

    for s in seed:
        cid = s["clip_id"]
        if args.only and cid not in args.only and cid in existing:
            catalog.append(existing[cid]); continue
        print(f"→ {cid}")
        base = {"clip_id": cid, "title": s["title"], "tags": s.get("tags", [])}
        if s.get("fallback"):
            base["fallback"] = True
        ov = s.get("override")
        if ov:
            segs = transcript(ov["video_id"])
            text = ""
            if isinstance(segs, list):
                text = " ".join(x["text"] for x in segs if ov["start_s"] - 1 <= x["start"] < ov["end_s"])
            entry = {**base, "video_id": ov["video_id"], "source_url": f"https://www.youtube.com/watch?v={ov['video_id']}",
                     "start_s": ov["start_s"], "end_s": ov["end_s"], "transcript": text or ov.get("transcript", ""),
                     "channel": ov.get("channel", ""), "verified": bool(ov.get("verified", False)), "method": "override"}
            catalog.append(entry)
            report += [f"## {cid} (override)", f"- {entry['source_url']}&t={entry['start_s']}s  [{entry['start_s']}–{entry['end_s']} sn]", ""]
            continue

        scored = distill_clip(s)
        report.append(f"## {cid}: {s['title']}")
        for i, c in enumerate(scored[:5]):
            mark = "✅ SEÇİLDİ" if i == 0 and c["score"] >= 0 else ""
            rng = f"{c.get('start_s','?')}–{c.get('end_s','?')} sn" if c["score"] >= 0 else c.get("note", "")
            report.append(f"- {mark} [{c['title']}](https://www.youtube.com/watch?v={c['video_id']}&t={c.get('start_s',0)}s) · {c['channel']} · skor {c['score']} · {rng}")
        report.append("")
        top = next((c for c in scored if c["score"] >= 0), None)
        if not top:
            print(f"  ! {cid}: transkriptli aday yok — seed'e override ekleyin", file=sys.stderr)
            if cid in existing:
                catalog.append(existing[cid])
            continue
        catalog.append({**base, "video_id": top["video_id"],
                        "source_url": f"https://www.youtube.com/watch?v={top['video_id']}",
                        "start_s": top["start_s"], "end_s": top["end_s"],
                        "transcript": re.sub(r"\s+", " ", top["text"]).strip()[:600],
                        "channel": top["channel"], "verified": False, "method": "auto"})

    OUT.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    REPORT.write_text("\n".join(report) + "\n", encoding="utf-8")
    print(f"\n✔ {len(catalog)} klip → {OUT.name}; rapor → tools/{REPORT.name}")
    missing = [s["clip_id"] for s in seed if s["clip_id"] not in {c['clip_id'] for c in catalog}]
    if missing:
        print("! eksik klipler (override gerekli):", ", ".join(missing))


if __name__ == "__main__":
    main()
