#!/usr/bin/env python3
"""Damıtma aracı: katalogdaki her klibin videosundan gerçek altyazıyı çekip aralığın metnini yazar.

Bu araç SORU ANINDA DEĞİL, katalog hazırlanırken çevrimdışı çalışır; hiçbir içerik üretmez,
YouTube'daki mevcut altyazıyı okur (Ödev 9 · Kural 1: transkript çıkarmak serbest).

Gereksinim (yalnız bu araç için):  pip install youtube-transcript-api

  python tools/transcripts.py                    # kuru koşu: hangi klipler güncellenir, metin yazmaz
  python tools/transcripts.py --write            # catalog.json'daki transcript alanlarını altyazıyla günceller
  python tools/transcripts.py --find 9IZ4qPAL-vA ups   # kelimenin videoda geçtiği saniyeler (aralık seçmek için)

YouTube bazı bulut/sunucu IP'lerinden gelen istekleri engeller; aracı kendi bilgisayarınızda çalıştırın.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Callable

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "catalog.json"
LANGS = ["en", "tr"]

Snippet = dict  # {"text": str, "start": float, "duration": float}
Fetcher = Callable[[str], "tuple[list[Snippet], str]"]


def segment_text(snippets: list[Snippet], start_s: float, end_s: float) -> str:
    """[start_s, end_s] aralığıyla kesişen altyazı parçalarının metni, tek satırda."""
    parts = [s["text"] for s in snippets
             if s["start"] < end_s and s["start"] + s.get("duration", 0.0) > start_s]
    return re.sub(r"\s+", " ", " ".join(parts)).strip()


def find_mentions(snippets: list[Snippet], word: str) -> list[int]:
    """Bir kelimenin (tam kelime, büyük/küçük harf duyarsız) söylendiği saniyeler."""
    pattern = re.compile(rf"\b{re.escape(word)}\b", re.IGNORECASE)
    return sorted({int(s["start"]) for s in snippets if pattern.search(s["text"])})


def update_catalog(catalog: dict, fetch: Fetcher) -> dict:
    """YouTube kliplerinin transcript alanını gerçek altyazıyla değiştirir; Türkçe özet summary_tr'de kalır.

    Altyazısı alınamayan ya da aralığında konuşma olmayan klip değişmez ve raporda 'failed' olarak görünür.
    Her video bir kez çekilir.
    """
    cache: dict[str, tuple[list[Snippet], str] | Exception] = {}
    report = {"updated": [], "failed": {}}
    for clip in catalog["clips"]:
        if clip.get("kind") != "youtube":
            continue
        vid = clip["video_id"]
        if vid not in cache:
            try:
                cache[vid] = fetch(vid)
            except Exception as exc:  # altyazı kapalı, IP engeli, video yok…
                cache[vid] = exc
        got = cache[vid]
        if isinstance(got, Exception):
            report["failed"][clip["clip_id"]] = f"{type(got).__name__}: {' '.join(str(got).split())[:110]}"
            continue
        snippets, lang = got
        text = segment_text(snippets, clip["start_s"], clip["end_s"])
        if not text:
            report["failed"][clip["clip_id"]] = "aralıkta altyazı yok"
            continue
        if clip.get("transcript_kind") == "ozet":
            clip["summary_tr"] = clip["transcript"]
        clip.update(transcript=text, transcript_kind="altyazi", transcript_lang=lang)
        report["updated"].append(clip["clip_id"])
    return report


def youtube_fetch(video_id: str) -> tuple[list[Snippet], str]:
    """youtube-transcript-api ile altyazıyı çeker (1.x ve eski 0.x API'lerini destekler)."""
    from youtube_transcript_api import YouTubeTranscriptApi

    if hasattr(YouTubeTranscriptApi, "fetch"):  # 1.x
        fetched = YouTubeTranscriptApi().fetch(video_id, languages=LANGS)
        return fetched.to_raw_data(), getattr(fetched, "language_code", "?")
    return YouTubeTranscriptApi.get_transcript(video_id, languages=LANGS), "?"  # 0.x


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--write", action="store_true", help="catalog.json'u güncelle")
    ap.add_argument("--find", nargs=2, metavar=("VIDEO_ID", "KELIME"), help="kelimenin geçtiği saniyeler")
    args = ap.parse_args()

    if args.find:
        video_id, word = args.find
        snippets, _ = youtube_fetch(video_id)
        secs = find_mentions(snippets, word)
        print(f"'{word}' → {len(secs)} kez:", ", ".join(f"{s // 60}:{s % 60:02d}" for s in secs) or "yok")
        return 0

    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    report = update_catalog(catalog, youtube_fetch)
    print(f"Güncellenecek klip: {len(report['updated'])}  ·  alınamayan: {len(report['failed'])}")
    for cid, why in report["failed"].items():
        print(f"  ✗ {cid}: {why}")
    if args.write and report["updated"]:
        CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"→ {CATALOG.name} güncellendi. Kontrol: python -m unittest discover -s tests")
    elif not args.write:
        print("(kuru koşu — yazmak için --write ekleyin)")
    return 0 if report["updated"] else 1


if __name__ == "__main__":
    sys.exit(main())
