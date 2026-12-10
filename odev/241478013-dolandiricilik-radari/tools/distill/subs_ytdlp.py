"""Transkripti eksik kalan videolar için yt-dlp ile otomatik Türkçe altyazı (json3) çeker."""
import json
import sys
import time
from pathlib import Path

import yt_dlp

tr_dir = Path(sys.argv[1])
raw = tr_dir / "_raw"
raw.mkdir(exist_ok=True)
todo = [p for p in tr_dir.glob("*.json") if not json.loads(p.read_text(encoding="utf-8")).get("segments")]
opts = {"quiet": True, "skip_download": True, "writesubtitles": True, "writeautomaticsub": True,
        "subtitleslangs": ["tr", "tr-orig"], "subtitlesformat": "json3", "outtmpl": str(raw / "%(id)s.%(ext)s"),
        "sleep_interval_subtitles": 2}
with yt_dlp.YoutubeDL(opts) as ydl:
    for p in todo:
        vid = p.stem
        try:
            ydl.download([f"https://www.youtube.com/watch?v={vid}"])
        except Exception as e:
            print(vid, "ERR", str(e)[:100])
            continue
        files = sorted(raw.glob(f"{vid}.*.json3"))
        if not files:
            print(vid, "altyazı yok")
            continue
        events = json.loads(files[0].read_text(encoding="utf-8")).get("events", [])
        segs = []
        for ev in events:
            text = "".join(s.get("utf8", "") for s in ev.get("segs", []) or []).strip()
            if text:
                segs.append({"s": round(ev["tStartMs"] / 1000, 1), "d": round(ev.get("dDurationMs", 0) / 1000, 1), "t": text})
        m = json.loads(p.read_text(encoding="utf-8"))
        m["segments"] = segs
        m.pop("transcript_error", None)
        p.write_text(json.dumps(m, ensure_ascii=False), encoding="utf-8")
        print(vid, "segs=", len(segs), flush=True)
        time.sleep(2)
