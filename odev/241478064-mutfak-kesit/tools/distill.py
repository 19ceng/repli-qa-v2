#!/usr/bin/env python3
"""Damıtma hattı (ÇEVRİMDIŞI, soru anında çalışmaz).

Her niyet için YouTube'da arama yapar, gömmeye izin veren ve İngilizce altyazısı olan
adayların altyazısını (video değil) indirir. Niyetin çapa kelimelerinin en yoğun geçtiği
15–45 sn'lik pencereyi bulur ve aday klip olarak yazar. Sonuçlar elle gözden geçirilir.
Kullanım: python tools/distill.py tools/intents.json tools/candidates.json
"""
import json, re, sys, urllib.request
import yt_dlp

def subs_json3(info):
    for src in ("subtitles", "automatic_captions"):
        for lang in ("en", "en-US", "en-GB", "en-orig"):
            for f in (info.get(src) or {}).get(lang, []):
                if f.get("ext") == "json3":
                    return src, f["url"]
    return None, None

def cues(url):
    data = json.loads(urllib.request.urlopen(url, timeout=30).read())
    out = []
    for ev in data.get("events", []):
        txt = "".join(s.get("utf8", "") for s in ev.get("segs", []) or []).replace("\n", " ").strip()
        if txt:
            out.append((ev["tStartMs"] / 1000, (ev["tStartMs"] + ev.get("dDurationMs", 0)) / 1000, txt))
    return out

def best_window(cs, anchors, min_len=15, max_len=45):
    best = None
    for i, (s, _, _) in enumerate(cs):
        j, text = i, []
        while j < len(cs) and cs[j][1] - s <= max_len:
            text.append(cs[j][2]); j += 1
        if j == i: continue
        e = cs[j - 1][1]
        if e - s < min_len: continue
        t = " ".join(text).lower()
        score = sum(t.count(a) for a in anchors) + 0.5 * len({a for a in anchors if a in t})
        if not best or score > best[0]:
            best = (score, s, e, " ".join(text))
    return best

def main(src, dst):
    intents = json.load(open(src, encoding="utf-8"))
    ydl = yt_dlp.YoutubeDL({"quiet": True, "skip_download": True, "noplaylist": True})
    out = []
    for it in intents:
        res = ydl.extract_info(f"ytsearch6:{it['query']}", download=False)
        cands = []
        for e in res["entries"]:
            if not e or (e.get("duration") or 0) > 1500 or not e.get("playable_in_embed", True):
                continue
            kind, url = subs_json3(e)
            if not url: continue
            try: cs = cues(url)
            except Exception: continue
            w = best_window(cs, [a.lower() for a in it["anchors"]])
            if not w: continue
            cands.append({"video_id": e["id"], "channel": e.get("channel"), "video_title": e.get("title"),
                          "views": e.get("view_count"), "subs": kind, "score": w[0],
                          "start_s": int(w[1]), "end_s": int(w[2] + 0.99), "transcript": re.sub(r"\s+", " ", w[3]).strip()})
        cands.sort(key=lambda c: (-c["score"], -(c["views"] or 0)))
        out.append({**it, "candidates": cands[:3]})
        top = cands[0] if cands else None
        print(it["clip_id"], "->", top and f"{top['video_id']} {top['start_s']}-{top['end_s']} score={top['score']} {top['channel']}", flush=True)
    json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
