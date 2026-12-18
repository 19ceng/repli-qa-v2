"""Damıtma: damitma_plani.json + YouTube altyazıları (.vtt) -> catalog.json

Kullanım: python tools/damit.py <altyazi_klasoru> [kanal_listesi.txt]
Altyazılar yt-dlp ile yalnızca .vtt olarak alındı (video indirilmedi):
  yt-dlp --skip-download --write-auto-subs --sub-langs tr-orig --sub-format vtt <url>
transcript alanı, klibin [start_s, end_s) aralığındaki otomatik altyazı satırlarıdır.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from vtt import parse, window  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def main(sub_dir, channels_file=None):
    plan = json.loads((ROOT / "tools" / "damitma_plani.json").read_text(encoding="utf-8"))
    channels = {}
    if channels_file:
        for line in Path(channels_file).read_text(encoding="utf-8").splitlines():
            vid, _, ch = line.partition("|")
            channels[vid.strip()] = ch.strip()
    catalog = []
    for p in plan:
        cues = parse(Path(sub_dir) / f"{p['vid']}.tr-orig.vtt")
        text = window(cues, p["start_s"], p["end_s"]).replace("&gt;", ">").replace("[Müzik]", "").strip()
        catalog.append({
            "clip_id": p["clip_id"],
            "source_url": f"https://www.youtube.com/watch?v={p['vid']}",
            "youtube_id": p["vid"],
            "channel": channels.get(p["vid"], ""),
            "start_s": p["start_s"],
            "end_s": p["end_s"],
            "title": p["title"],
            "transcript": " ".join(text.split()),
            "tags": p["tags"],
        })
    out = ROOT / "catalog.json"
    out.write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(catalog)} klip -> {out}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
