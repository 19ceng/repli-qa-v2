#!/usr/bin/env python3
"""Damıtma: data/distill_spec.json'daki elle seçilmiş aralıkları gerçek transkriptle eşleyip catalog.json üretir.

Adımlar (her klip için):
  1. Videonun İngilizce transkriptini al (youtube-transcript-api; .cache/transcripts/ altında önbellek).
  2. Başlangıcı, istenen saniyeye en yakın transkript satırının başına hizala (cümle ortasından başlamasın).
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

FALLBACK = {
    "clip_id": "FALLBACK_01",
    "category": "fallback",
    "title": "Nöbetçi teknisyen: bu soru için katalogda klip yok",
    "summary_tr": "Soru Modbus RTU, RS-485 ya da STM32 UART kapsamında değil ya da güvenlik kuralına takıldı. "
                  "Belirtiyi bu terimlerle yeniden yazın ya da hattan yakaladığınız çerçeveyi yapıştırın.",
    "tags": ["fallback", "kapsam dışı", "güvenli cevap"],
    "keywords": {},
    "kind": "local",
    "video": "clips/FALLBACK_01.mp4",
    "source_url": "https://github.com/abdulkadirelaldi/repli-qa/blob/odev9/231118077-modbus-ariza-hatti/odev/231118077-modbus-ariza-hatti/clips/FALLBACK_01.mp4",
    "channel": "Modbus Arıza Hattı (kendi kaydımız, çevrimdışı üretildi)",
    "start_s": 0,
    "end_s": 19,
    "transcript": "Bunu katalogda bulamadım. Ben yalnızca Modbus RTU, RS-485 ve STM32 UART arızalarına bakıyorum. "
                  "Belirtiyi bu terimlerle anlat ya da hattan yakaladığın çerçeveyi yapıştır; doğru videonun "
                  "doğru saniyesini açayım.",
}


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


def distill(spec: dict) -> dict:
    rows = transcript(spec["video_id"])
    start = max([r["s"] for r in rows if r["s"] <= spec["start"] + 1] or [0])
    start_s, end_s = int(start), int(spec["end"])
    if not MIN_S <= end_s - start_s <= MAX_S:
        sys.exit(f"{spec['clip_id']}: süre {end_s - start_s} sn, 10–60 dışında")
    text = " ".join(r["t"].replace("\n", " ") for r in rows if start_s <= r["s"] < end_s)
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
    clips = [distill(s) for s in spec["clips"]] + [FALLBACK]
    out = {
        "domain": "STM32 + RS-485 Modbus RTU arıza teşhisi",
        "fallback_clip_id": "FALLBACK_01",
        "wait_video": "clips/WAIT_LOOP.mp4",
        "clips": clips,
    }
    (HERE / "catalog.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for c in clips:
        print(f"{c['clip_id']:22s} {c['end_s'] - c['start_s']:3d} sn  {c.get('channel', '')[:40]}")
    print(f"{len(clips) - 1} klip + fallback → catalog.json")


if __name__ == "__main__":
    main()
