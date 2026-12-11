"""Katalogdaki her klibin YouTube'da hâlâ var ve gömülebilir olduğunu kontrol eder.

Birim testleri katalog ŞEKLİNİ doğrular (link var mı, 10–60 sn mi) ama videonun silinip
silinmediğini ya da gömmenin kapatılıp kapatılmadığını bilemez. Bunu internet gerektiren bu
komut yakalar:   python check_embeds.py
"""
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

clips = json.loads((Path(__file__).parent / "src" / "catalog.json").read_text(encoding="utf-8"))["clips"]
bad = 0
for c in clips:
    url = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(c["source_url"], safe="")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "dizi-kalip"}), timeout=10) as r:
            title = json.loads(r.read().decode("utf-8")).get("title", "")
            print(f"OK   {c['clip_id']:<20} {c['start_s']:>5}-{c['end_s']:<5} {title[:60]}")
    except urllib.error.HTTPError as e:
        bad += 1
        why = {401: "gömme kapalı", 403: "gömme kapalı", 404: "video yok/özel"}.get(e.code, str(e.code))
        print(f"FAIL {c['clip_id']:<20} HTTP {e.code} ({why})  {c['source_url']}")
print(f"\n{len(clips) - bad}/{len(clips)} klip oynatılabilir.")
sys.exit(1 if bad else 0)
