#!/usr/bin/env python3
"""Damıtma adım 2: videonun Türkçe altyazısını (otomatik dahil) zaman damgalı indirir.

Video dosyası indirilmez; yalnızca altyazı metni okunur ve build/transcripts/<id>.json'a yazılır.
Kullanım: py tools/yt_transcript.py <video_id> [<video_id> ...] [--print]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from youtube_transcript_api import YouTubeTranscriptApi

OUT = Path(__file__).resolve().parent.parent / "build" / "transcripts"


def fetch(video_id: str) -> list[dict]:
    cache = OUT / f"{video_id}.json"
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    tr = YouTubeTranscriptApi().fetch(video_id, languages=["tr"])
    rows = [{"start": round(s.start, 2), "dur": round(s.duration, 2), "text": s.text} for s in tr]
    OUT.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(rows, ensure_ascii=False, indent=0), encoding="utf-8")
    return rows


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="+")
    ap.add_argument("--print", action="store_true")
    a = ap.parse_args()
    for vid in a.ids:
        try:
            rows = fetch(vid)
        except Exception as e:  # noqa: BLE001
            print(f"{vid}: altyazı yok ({type(e).__name__})")
            continue
        print(f"{vid}: {len(rows)} satır, {rows[-1]['start']:.0f} sn")
        if a.print:
            for r in rows:
                print(f"  {r['start']:7.1f}  {r['text']}")
