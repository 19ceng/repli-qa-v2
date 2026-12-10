#!/usr/bin/env python3
"""Damıtma: tools/clip_ranges.json + YouTube altyazıları → catalog.json  (ÇEVRİMDIŞI, bir kez)

Soru anında çalışmaz. Kataloğu hazırlamak için kullanılır:
  pip install youtube-transcript-api
  python tools/distill.py                      # altyazıları indirir, .cache/ altına saklar
  python tools/distill.py --cache .cache/tr    # yalnızca önbellekten

Her klip için videonun zaman damgalı altyazısından [start_s, end_s) aralığına düşen satırlar
alınır ve `transcript` alanına yazılır. Video indirilmez; yalnızca altyazı metni okunur.
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
NOISE = re.compile(r"\[(müzik|Müzik|music)\]|>>")


def load_transcript(video_id: str, cache: Path) -> list[dict]:
    f = cache / f"{video_id}.json"
    if f.exists():
        return json.loads(f.read_text(encoding="utf-8"))
    from youtube_transcript_api import YouTubeTranscriptApi  # yalnızca damıtma sırasında gerekir

    rows = [{"s": round(x.start, 1), "d": round(x.duration, 1), "t": x.text}
            for x in YouTubeTranscriptApi().fetch(video_id, languages=["tr", "en"])]
    cache.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    return rows


def cut(rows: list[dict], start: float, end: float) -> str:
    # Altyazı satırı aralığın içinde başlıyorsa klibin içinde söylenmiştir (0,8 sn tolerans).
    parts = [r["t"] for r in rows if start - 0.8 <= r["s"] < end]
    text = NOISE.sub(" ", " ".join(parts))
    return re.sub(r"\s+", " ", text).strip()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", default=str(ROOT / ".cache" / "transcripts"))
    args = ap.parse_args()
    spec = json.loads((HERE / "clip_ranges.json").read_text(encoding="utf-8"))
    cache = Path(args.cache)

    clips = []
    for c in spec["clips"]:
        v = spec["videos"][c["video_id"]]
        clips.append({
            "clip_id": c["clip_id"],
            "title": c["title"],
            "category": c["category"],
            "emergency_112": c["emergency_112"],
            "tags": c["tags"],
            "video_id": c["video_id"],
            "start_s": c["start_s"],
            "end_s": c["end_s"],
            "source_url": f"https://www.youtube.com/watch?v={c['video_id']}",
            "channel": v["channel"],
            "video_title": v["video_title"],
            "transcript": cut(load_transcript(c["video_id"], cache), c["start_s"], c["end_s"]),
        })

    out = {
        "_comment": "Damıtılmış katalog. tools/distill.py ile tools/clip_ranges.json'dan üretildi; elle düzenlemeyin.",
        "fallback_clip_id": spec["fallback_clip_id"],
        "clips": clips,
    }
    (ROOT / "catalog.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    secs = sum(c["end_s"] - c["start_s"] for c in clips)
    print(f"{len(clips)} klip · {len(spec['videos'])} kaynak video · toplam {secs} sn oynatılabilir içerik")


if __name__ == "__main__":
    main()
