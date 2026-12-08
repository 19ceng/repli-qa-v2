"""Offline catalog distillation helper (never runs at question time).

    pip install yt-dlp
    python tools/distill.py search "kızılay yanık ilk yardım" [-n 8]   # candidate videos
    python tools/distill.py fetch VIDEO_ID [VIDEO_ID ...]               # metadata + timed Turkish captions
    python tools/distill.py show VIDEO_ID                                # print captions with timestamps

Only metadata and caption text are downloaded (yt-dlp --skip-download); videos are never downloaded.
Fetched data is stored in tools/sources/<video_id>.json as evidence of how each clip range was chosen.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

SOURCES = Path(__file__).resolve().parent / "sources"


def ytdlp(*args: str) -> str:
    proc = subprocess.run([sys.executable, "-m", "yt_dlp", "--no-warnings", *args],
                          capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip()[-400:])
    return proc.stdout


def search(query: str, n: int) -> list[dict]:
    out = ytdlp("--flat-playlist", "-J", f"ytsearch{n}:{query}")
    entries = json.loads(out).get("entries", [])
    return [{"id": e["id"], "title": e.get("title"), "channel": e.get("channel"),
             "duration": e.get("duration")} for e in entries]


def parse_vtt(text: str) -> list[dict]:
    """YouTube auto-captions repeat each line while it scrolls; keep each line once with its first time."""
    cues, seen = [], set()
    for start, body in re.findall(r"(\d\d:\d\d:\d\d\.\d+) --> [^\n]*\n(.*?)(?:\n\n|\Z)", text, re.S):
        h, m, s = start.split(":")
        t = int(h) * 3600 + int(m) * 60 + float(s)
        for line in body.splitlines():
            line = re.sub(r"<[^>]+>", "", line).strip()
            if line and line not in seen:
                seen.add(line)
                cues.append({"t": round(t, 1), "text": line})
    return cues


def fetch(video_id: str) -> dict:
    url = f"https://www.youtube.com/watch?v={video_id}"
    meta = json.loads(ytdlp("-J", "--skip-download", url))
    cues, lang = [], None
    with tempfile.TemporaryDirectory() as tmp:
        try:
            ytdlp("--skip-download", "--write-subs", "--write-auto-subs", "--sub-langs", "tr-orig,tr",
                  "--sub-format", "vtt", "-o", str(Path(tmp) / "%(id)s.%(ext)s"), url)
        except RuntimeError:
            pass
        for name in ("tr-orig", "tr"):
            f = Path(tmp) / f"{video_id}.{name}.vtt"
            if f.exists():
                cues, lang = parse_vtt(f.read_text(encoding="utf-8")), name
                break
    record = {
        "video_id": video_id, "source_url": url, "title": meta.get("title"),
        "channel": meta.get("channel"), "duration": meta.get("duration"),
        "playable_in_embed": meta.get("playable_in_embed"), "caption_lang": lang, "cues": cues,
    }
    SOURCES.mkdir(exist_ok=True)
    (SOURCES / f"{video_id}.json").write_text(json.dumps(record, ensure_ascii=False, indent=1), encoding="utf-8")
    return record


def main(argv=None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("search"); s.add_argument("query"); s.add_argument("-n", type=int, default=8)
    f = sub.add_parser("fetch"); f.add_argument("ids", nargs="+")
    sh = sub.add_parser("show"); sh.add_argument("id")
    args = p.parse_args(argv)
    if args.cmd == "search":
        for e in search(args.query, args.n):
            print(f"{e['id']} | {e['duration'] or '?':>5} s | {e['channel']} | {e['title']}")
    elif args.cmd == "fetch":
        for vid in args.ids:
            r = fetch(vid)
            print(f"{vid}: {r['duration']} s, gömme={r['playable_in_embed']}, altyazı={r['caption_lang']}, "
                  f"{len(r['cues'])} satır | {r['channel']} | {r['title']}")
    else:
        r = json.loads((SOURCES / f"{args.id}.json").read_text(encoding="utf-8"))
        print(f"{r['title']} ({r['duration']} s, {r['channel']})")
        for c in r["cues"]:
            print(f"{c['t']:>6.1f}  {c['text']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
