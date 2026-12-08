"""Assemble catalog.json from tools/catalog_spec.json (hand-picked ranges + tags) and tools/sources/*.json
(timed captions fetched by tools/distill.py). Offline step; never runs at question time.

    python tools/build_catalog.py

The transcript of a clip is the spec's hand-corrected `transcript` if given, else the caption lines that start inside [start_s, end_s). Entries already in
catalog.json keep their hand-edited transcript and `verified` flag as long as their range is unchanged.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPEC = ROOT / "tools" / "catalog_spec.json"
SOURCES = ROOT / "tools" / "sources"
OUT = ROOT / "catalog.json"
CHANNEL_TR = {"Turkish Red Crescent Academy": "Türk Kızılay Akademi", "Turkish Red Crescent": "Türk Kızılay"}


def transcript(cues: list[dict], start: float, end: float) -> str:
    words = " ".join(c["text"] for c in cues if start - 0.5 <= c["t"] < end)
    words = re.sub(r"\[(müzik|Müzik)\]|&gt;&gt;", " ", words)
    return " ".join(words.split())


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    old = {c["clip_id"]: c for c in json.loads(OUT.read_text(encoding="utf-8"))} if OUT.exists() else {}
    catalog = []
    for item in spec:
        src = json.loads((SOURCES / f"{item['video_id']}.json").read_text(encoding="utf-8"))
        if not src.get("playable_in_embed"):
            raise SystemExit(f"{item['clip_id']}: video gömmeye kapalı")
        entry = {
            "clip_id": item["clip_id"],
            "category": item["category"],
            "title": item["title"],
            "source_url": src["source_url"],
            "video_id": item["video_id"],
            # yt-dlp may return a localized (English) channel name; use the channel's Turkish name
            "channel": CHANNEL_TR.get(src["channel"], src["channel"]),
            "start_s": item["start_s"],
            "end_s": item["end_s"],
            # hand-corrected transcript (unpunctuated or wrong auto-captions) wins over the raw captions
            "transcript": item.get("transcript") or transcript(src["cues"], item["start_s"], item["end_s"]),
            "tags": item["tags"],
            "verified": False,
        }
        prev = old.get(item["clip_id"])
        if prev and (prev["video_id"], prev["start_s"], prev["end_s"]) == (entry["video_id"], entry["start_s"], entry["end_s"]):
            entry["verified"] = prev["verified"]
            if not item.get("transcript"):  # the spec's hand-corrected transcript always wins
                entry["transcript"] = prev["transcript"]
        catalog.append(entry)
    OUT.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(catalog)} kayıt yazıldı · doğrulanmış: {sum(c['verified'] for c in catalog)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
