#!/usr/bin/env python3
"""Katalogdaki her klibin start_s..end_s aralığına düşen YouTube altyazısını çıkarır (çevrimdışı damıtma aracı).

Bu araç SORU ANINDA çalışmaz; kataloğu hazırlarken bir kez, öğrencinin kendi bilgisayarında çalıştırılır.
Gereksinim:  pip install youtube-transcript-api
Kullanım:    python tools/fetch_transcripts.py            (catalog.json'u yerinde günceller)
             python tools/fetch_transcripts.py --dry-run  (yalnızca ekrana yazar)

Altyazısı olmayan videolarda transcript boş kalır ve transcript_status="unavailable" yazılır.
Otomatik (ASR) altyazılar hatalı olabilir: transcript_status="auto" olanları izleyerek elle kontrol edin.
"""
import json
import sys
from pathlib import Path

try:
    from youtube_transcript_api import YouTubeTranscriptApi
except ImportError:
    sys.exit("Önce kurun: pip install youtube-transcript-api")

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "catalog.json"


def fetch(video_id):
    api = YouTubeTranscriptApi()
    listing = api.list(video_id)
    for finder, status in ((listing.find_manually_created_transcript, "manual"), (listing.find_generated_transcript, "auto")):
        try:
            return finder(["tr", "en"]).fetch(), status
        except Exception:
            continue
    return None, "unavailable"


def main():
    dry = "--dry-run" in sys.argv
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    for clip in data["clips"]:
        try:
            snippets, status = fetch(clip["video_id"])
        except Exception as exc:  # ağ / erişim hatası
            print(f"! {clip['clip_id']}: {type(exc).__name__}: {exc}"[:200])
            continue
        if snippets is None:
            clip["transcript"], clip["transcript_status"] = "", "unavailable"
        else:
            parts = [s.text for s in snippets if s.start < clip["end_s"] and s.start + s.duration > clip["start_s"]]
            clip["transcript"] = " ".join(" ".join(parts).split())
            clip["transcript_status"] = status
        print(f"{clip['clip_id']:24} {clip['transcript_status']:11} {clip['transcript'][:70]}")
    if not dry:
        CATALOG.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"→ {CATALOG} güncellendi")


if __name__ == "__main__":
    main()
