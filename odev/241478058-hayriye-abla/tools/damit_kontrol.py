"""Damıtma 2. adım: seçilen videoların başka sitelere gömülebildiğini
(playable_in_embed) kontrol eder; eksik konular için ek arama yapar.

Kullanım (proje klasöründe):
    python tools/damit_kontrol.py

Okur : damitma/secim.json          (seçilen klipler: video id + aralık)
Yazar: damitma/embed_kontrol.json  (her video için gömme izni, süre, kanal)
       damitma/ham/...             (ek aramaların altyazıları, damit_ara.py ile aynı)
"""
import json
import sys
from pathlib import Path

try:
    from yt_dlp import YoutubeDL
except ImportError:
    sys.exit("Önce şunu çalıştır:  pip install yt-dlp")

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

KOK = Path(__file__).resolve().parent.parent
DAM = KOK / "damitma"

# İlk turda iyi aday çıkmayan konular için ek sorgular
EK_SORGULAR = [
    ("EV_OZLEMI", "üniversitede ev özlemi ile baş etmek"),
    ("EV_OZLEMI", "gurbette aile özlemi psikolog önerileri"),
    ("EV_OZLEMI", "yeni şehre uyum sağlamak üniversite öğrencisi"),
]


def main() -> None:
    secim = json.loads((DAM / "secim.json").read_text(encoding="utf-8"))
    idler = sorted({k["video_id"] for k in secim})

    sonuc = {}
    with YoutubeDL({"quiet": True, "no_warnings": True, "ignoreerrors": True,
                    "skip_download": True}) as ydl:
        for i, vid in enumerate(idler, 1):
            info = ydl.extract_info(f"https://www.youtube.com/watch?v={vid}",
                                    download=False) or {}
            gom = info.get("playable_in_embed")
            sonuc[vid] = {
                "gomulebilir": gom, "baslik": info.get("title"),
                "kanal": info.get("channel"), "sure_s": info.get("duration"),
                "yuklenme": info.get("upload_date"),
            }
            isaret = "✓" if gom else ("✗ GÖMÜLEMEZ" if gom is False else "? bilinmiyor")
            print(f"[{i}/{len(idler)}] {isaret}  {vid}  {info.get('title')}")

    (DAM / "embed_kontrol.json").write_text(
        json.dumps(sonuc, ensure_ascii=False, indent=1), encoding="utf-8")

    # ek aramalar (altyazılar damitma/ham/ altına)
    ham = DAM / "ham"
    ham.mkdir(parents=True, exist_ok=True)
    ayar = {
        "skip_download": True, "writesubtitles": True, "writeautomaticsub": True,
        "subtitleslangs": ["tr", "tr-orig"], "subtitlesformat": "json3",
        "outtmpl": str(ham / "%(id)s.%(ext)s"), "sleep_interval_subtitles": 1,
        "ignoreerrors": True, "quiet": True, "no_warnings": True,
    }
    with YoutubeDL(ayar) as ydl, (ham / "adaylar.jsonl").open("a", encoding="utf-8") as f:
        for konu, sorgu in EK_SORGULAR:
            print(f"\n{konu}: {sorgu} ...", flush=True)
            r = ydl.extract_info(f"ytsearch5:{sorgu}", download=True) or {}
            for e in r.get("entries") or []:
                if not e:
                    continue
                f.write(json.dumps({
                    "konu": konu, "sorgu": sorgu, "id": e["id"], "baslik": e.get("title"),
                    "kanal": e.get("channel"), "sure_s": e.get("duration"),
                    "izlenme": e.get("view_count"),
                    "gomulebilir": e.get("playable_in_embed"),
                }, ensure_ascii=False) + "\n")
                print(f"     {e.get('title')}")

    hayir = [v for v, d in sonuc.items() if d["gomulebilir"] is False]
    print(f"\nBitti. Gömülemeyen video sayısı: {len(hayir)} {hayir}")


if __name__ == "__main__":
    main()
