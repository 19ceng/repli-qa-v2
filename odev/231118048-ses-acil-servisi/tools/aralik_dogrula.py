"""Katalogdaki her aralığı YouTube'un gerçek altyazısıyla karşılaştırır.

Kurulum:    pip install youtube-transcript-api
Çalıştırma: python tools/aralik_dogrula.py [altyazı_klasörü]
Aralıkta `check` sözcüklerinin tamamı geçmiyorsa klip HATALI sayılır.
Klasör verilirse <video_id>.json ([[başlangıç, süre, metin], ...]) dosyaları okunur, YouTube'a gidilmez.
YouTube çok sık istekte IP'yi geçici engeller; bu yüzden videolar tek tek ve arayla istenir.
"""
import json
import sys
import time
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
clips = json.loads((Path(__file__).parent.parent / "catalog.json").read_text(encoding="utf-8"))["clips"]


def sade(s):
    return " ".join(s.replace("I", "ı").replace("İ", "i").lower().split())


def altyazi_oku(vid):
    if len(sys.argv) > 1:
        return [(b, m) for b, _, m in json.loads((Path(sys.argv[1]) / f"{vid}.json").read_text(encoding="utf-8"))]
    from youtube_transcript_api import YouTubeTranscriptApi
    time.sleep(2)
    return [(p.start, p.text) for p in YouTubeTranscriptApi().fetch(vid, languages=["tr"])]


altyazi = {v: altyazi_oku(v) for v in sorted({c["video_id"] for c in clips})}

hata = 0
for c in clips:
    metin = sade(" ".join(m for b, m in altyazi[c["video_id"]] if c["start_s"] - 2 <= b < c["end_s"]))
    eksik = [k for k in c["check"] if sade(k) not in metin]
    hata += bool(eksik)
    print("HATALI" if eksik else "tamam ", c["clip_id"], f'{c["end_s"] - c["start_s"]} sn', *eksik)
print(f"{len(clips) - hata}/{len(clips)} aralık doğrulandı")
sys.exit(bool(hata))
