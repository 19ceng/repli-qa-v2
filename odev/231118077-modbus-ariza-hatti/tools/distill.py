#!/usr/bin/env python3
"""Damıtma: data/distill_spec.json'daki elle seçilmiş aralıkları gerçek transkriptle eşleyip catalog.json üretir.

Adımlar (her klip için):
  1. Videonun İngilizce transkriptini al (youtube-transcript-api; .cache/transcripts/ altında önbellek).
  2. Aralığı cümle sınırına hizala: başlangıç bir cümlenin başı, bitiş sonraki cümlenin başı (snap()).
  3. Aralıkta söylenen metni `transcript` alanına yaz; süre 10–60 sn dışındaysa dur.
  4. Kanal ve video başlığını YouTube oEmbed'den al (oEmbed 200 = gömme izni var).

Videolar indirilmez. Ham transkriptler commit'lenmez (yalnızca klip aralığındaki metin katalogdadır).

Kullanım:  pip install youtube-transcript-api && python3 tools/distill.py
"""

import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
CACHE = HERE / ".cache" / "transcripts"
MIN_S, MAX_S = 10, 60

# Fallback ve bekleme döngüsü de kaynak videolardan alınan kesitlerdir; hiçbir şey üretilmez.
FALLBACK_SPEC = {
    "clip_id": "FALLBACK_01",
    "video_id": "9GQtqdugvRM",
    "start": 602,
    "end": 640,
    "category": "fallback",
    "title": "Eşleşen klip yok: her RS-485 hattında geçerli 5 temel kontrol",
    "summary_tr": "Soru katalogdaki belirtilerle eşleşmedi ya da güvenlik kuralına takıldı. Cevap uydurmak yerine "
                  "her RS-485 hattında geçerli 5 temel kontrolü anlatan kesit oynar. Belirtiyi Modbus/RS-485/STM32 "
                  "terimleriyle yeniden yazın ya da hattan yakaladığınız çerçeveyi yapıştırın.",
    "tags": ["fallback", "kapsam dışı", "güvenli cevap", "kontrol listesi"],
    "keywords": {},
}
# Boştayken ve karar beklenirken sessiz döngüde oynayan kesit (canlı Modbus logu + osiloskop görüntüsü).
WAIT_LOOP = {"video_id": "9GQtqdugvRM", "start_s": 0, "end_s": 14}


def transcript(video_id: str) -> list[dict]:
    p = CACHE / f"{video_id}.json"
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    from youtube_transcript_api import YouTubeTranscriptApi  # yalnızca önbellek yoksa gerekir
    t = YouTubeTranscriptApi().fetch(video_id, languages=["en", "en-US", "en-GB"])
    rows = [{"s": round(x.start, 1), "d": round(x.duration, 1), "t": x.text} for x in t.snippets]
    CACHE.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    return rows


def oembed(video_id: str) -> dict:
    url = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(
        f"https://www.youtube.com/watch?v={video_id}", safe="")
    with urllib.request.urlopen(url, timeout=10) as r:  # 401/404 → gömülemez, istisna
        return json.loads(r.read())


END_PUNCT = (".", "?", "!", ":", "…")


def _ends_sentence(text: str) -> bool:
    return text.replace("[music]", "").strip().endswith(END_PUNCT)


def snap(rows: list[dict], start: float, end: float) -> tuple[int, int]:
    """Aralığı cümle sınırlarına hizala: başlangıç bir cümlenin ilk satırı, bitiş bir sonraki cümlenin başı.

    Başlangıç en fazla 12 sn geriye, bitiş en fazla 10 sn ileriye kayar; 10–60 sn kuralı korunur.
    Uygun sınır yoksa elle verilen değer kalır.
    """
    begins = [r["s"] for i, r in enumerate(rows) if i == 0 or _ends_sentence(rows[i - 1]["t"])]
    s_cands = sorted((b for b in begins if start - 12 <= b <= start + 1), reverse=True)
    for s in s_cands:  # en yakın cümle başından başlayarak, 10–60 sn'ye sığan ilk hizalama
        e_fwd = [b for b in begins if end - 1 <= b <= end + 10 and MIN_S <= b - s <= MAX_S]
        e_back = [b for b in begins if end - 10 <= b < end - 1 and MIN_S <= b - s <= MAX_S]
        if e_fwd or e_back:
            e = min(e_fwd) if e_fwd else max(e_back)
            return int(s), int(e)
    return int(start), int(end)  # noktalamasız transkript: elle seçilen (cümle ortası olmayan) saniyeler


def distill(spec: dict) -> dict:
    rows = transcript(spec["video_id"])
    start_s, end_s = snap(rows, spec["start"], spec["end"])
    if not MIN_S <= end_s - start_s <= MAX_S:
        sys.exit(f"{spec['clip_id']}: süre {end_s - start_s} sn, 10–60 dışında")
    # aralıkla çakışan her satır (ortasından başlanan satır dahil)
    text = " ".join(r["t"].replace("\n", " ") for r in rows if r["s"] + r.get("d", 0) > start_s + 0.5 and r["s"] < end_s - 0.3)
    meta = oembed(spec["video_id"])
    clip = {k: spec[k] for k in ("clip_id", "category", "title", "summary_tr", "tags", "keywords")}
    clip.update({
        "kind": "youtube",
        "video_id": spec["video_id"],
        "source_url": f"https://www.youtube.com/watch?v={spec['video_id']}&t={start_s}s",
        "channel": meta["author_name"],
        "video_title": meta["title"],
        "start_s": start_s,
        "end_s": end_s,
        "transcript": " ".join(text.replace("[music]", "").split()),
    })
    return clip


def main():
    spec = json.loads((HERE / "data" / "distill_spec.json").read_text(encoding="utf-8"))
    clips = [distill(s) for s in spec["clips"]] + [distill(FALLBACK_SPEC)]
    out = {
        "domain": "STM32 + RS-485 Modbus RTU arıza teşhisi",
        "fallback_clip_id": "FALLBACK_01",
        "wait_loop": WAIT_LOOP,
        "clips": clips,
    }
    (HERE / "catalog.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for c in clips:
        print(f"{c['clip_id']:22s} {c['end_s'] - c['start_s']:3d} sn  {c.get('channel', '')[:40]}")
    print(f"{len(clips) - 1} klip + fallback → catalog.json")


if __name__ == "__main__":
    main()
