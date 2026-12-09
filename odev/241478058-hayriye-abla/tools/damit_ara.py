"""Damıtma 1. adım: YouTube'da her yurt derdi için aday video arar ve
zaman damgalı Türkçe altyazılarını indirir (video İNDİRMEZ, sadece altyazı).

Kullanım (proje klasöründe, Git Bash):
    pip install yt-dlp
    python tools/damit_ara.py            # tüm sorgular (kaldığı yerden devam eder)
    python tools/damit_ara.py --n 3      # sorgu başına 3 aday
    python tools/damit_ara.py --ek       # yalnızca EK_SORGULAR (2. tur: ayrılık + komik anekdotlar)

Çıktı:
    damitma/ham/<video_id>.<dil>.json3   -> zaman damgalı altyazı
    damitma/ham/adaylar.jsonl            -> sorgu, video id, başlık, kanal, süre, izlenme

damitma/ham/ .gitignore'dadır: ham altyazılar repoya girmez, yalnızca
seçilen aralıklar (catalog.json'daki transcript alanı) girer.
"""
import argparse
import json
import sys
import time
from pathlib import Path

try:
    from yt_dlp import YoutubeDL
    from yt_dlp.utils import match_filter_func
except ImportError:
    sys.exit("Önce şunu çalıştır:  pip install yt-dlp")

# Windows konsolunda Türkçe karakterler bozulmasın
try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

KOK = Path(__file__).resolve().parent.parent
HAM = KOK / "damitma" / "ham"

# (konu, arama sorgusu) — her konu için 1-2 farklı açıdan arama
SORGULAR = [
    ("CAMASIR", "çamaşır yıkarken renkli beyaz ayırma püf noktaları"),
    ("CAMASIR", "çamaşır boyandı nasıl düzelir"),
    ("CAMASIRHANE_SIRA", "kyk yurt çamaşırhane"),
    ("YEMEK", "yurt odasında ocaksız kolay yemek"),
    ("YEMEK", "kyk yurt yemekhane"),
    ("BUTCE", "öğrenci bütçe yönetimi para biriktirme"),
    ("BURS_KYK", "kyk burs kredi ne zaman yatar"),
    ("YURT_UCRETI", "kyk yurt ücreti nasıl ödenir"),
    ("GURULTU", "oda arkadaşı gürültü yapıyor ne yapmalı"),
    ("GURULTU", "gürültüde uyuyamıyorum uyku önerileri"),
    ("TEMIZLIK", "oda arkadaşı ile temizlik sorunu"),
    ("ODA_DEGISIMI", "kyk yurt oda değişikliği nasıl yapılır"),
    ("KOKU_SIGARA", "odadaki sigara kokusu nasıl gider"),
    ("GIRIS_SAATI", "kyk yurt giriş çıkış saatleri izin"),
    ("ZIYARETCI", "kyk yurt ziyaretçi misafir kuralları"),
    ("KARGO", "kyk yurda kargo nasıl gelir"),
    ("YURT_KURALI", "kyk yurt kuralları yasaklar"),
    ("HASTALIK", "grip olunca ne yapmalı hekim önerileri"),
    ("EV_OZLEMI", "ev özlemi ile nasıl başa çıkılır psikolog"),
    ("YALNIZLIK", "üniversitede yalnızlık arkadaş edinememek psikolog"),
    ("SINAV_STRESI", "sınav kaygısı ile başa çıkma psikolog"),
    ("SINAV_STRESI", "verimli ders çalışma pomodoro tekniği"),
    ("ISINMA", "petek havası nasıl alınır kalorifer ısınmıyor"),
    ("ARIZA", "tıkalı lavabo gideri nasıl açılır"),
    ("INTERNET", "eduroam nasıl bağlanılır"),
    ("INTERNET", "wifi bağlı ama internet yok çözüm"),
    ("KAYIP_ESYA", "kimlik kartı kaybolursa ne yapmalı"),
    ("YANGIN_ALARMI", "yangın anında tahliye nasıl yapılır afad"),
    ("ACIL_SAGLIK", "bayılan kişiye ilk yardım nasıl yapılır"),
    ("SIDDET_TEHDIT", "tehdit taciz durumunda ne yapmalı kades"),
    ("ANEKDOT", "hababam sınıfı yatakhane sahnesi"),
    ("ANEKDOT", "hababam sınıfı sınav kopya sahnesi"),
]


# 2. tur (8 Ara): canlı denemede "sevgilimden ayrıldım" yalnızlık klibine gitti ve
# alakasız bulundu -> ayrılığa özel klip; ayrıca dizi/film/stand-up anekdotları.
EK_SORGULAR = [
    ("AYRILIK", "ayrılık acısı nasıl geçer psikolog"),
    ("AYRILIK", "sevgiliden ayrıldıktan sonra ne yapmalı"),
    ("ANEKDOT", "leyla ile mecnun ayrılık sahnesi"),
    ("ANEKDOT", "cem yılmaz sevgiliden ayrılmak"),
    ("ANEKDOT", "cem yılmaz yurt öğrenci"),
    ("ANEKDOT", "leyla ile mecnun komik sahneler"),
    ("ANEKDOT", "kemal sunal sınav sahnesi"),
    ("ANEKDOT", "avrupa yakası komik sahne"),
    ("ANEKDOT", "çok güzel hareketler bunlar öğrenci evi"),
]


def yapilmis_sorgular(adaylar: Path) -> set:
    if not adaylar.exists():
        return set()
    with adaylar.open(encoding="utf-8") as f:
        return {json.loads(s)["sorgu"] for s in f if s.strip()}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=5, help="sorgu başına aday sayısı")
    ap.add_argument("--ek", action="store_true", help="yalnızca EK_SORGULAR'ı çalıştır")
    args = ap.parse_args()
    sorgular = EK_SORGULAR if args.ek else SORGULAR

    HAM.mkdir(parents=True, exist_ok=True)
    adaylar = HAM / "adaylar.jsonl"
    bitti = yapilmis_sorgular(adaylar)

    ayar = {
        "skip_download": True,          # videoyu indirme, telif: sadece altyazı
        "writesubtitles": True,         # varsa elle yazılmış altyazı
        "writeautomaticsub": True,      # yoksa otomatik altyazı
        "subtitleslangs": ["tr", "tr-orig"],
        "subtitlesformat": "json3",     # her satırda başlangıç ms'si var
        "outtmpl": str(HAM / "%(id)s.%(ext)s"),
        "match_filter": match_filter_func("duration >= 60 & duration <= 1800"),
        "sleep_interval_subtitles": 1,
        "ignoreerrors": True,
        "quiet": True,
        "no_warnings": True,
    }

    with YoutubeDL(ayar) as ydl:
        for i, (konu, sorgu) in enumerate(sorgular, 1):
            if sorgu in bitti:
                print(f"[{i}/{len(sorgular)}] atlandı (zaten var): {sorgu}")
                continue
            print(f"[{i}/{len(sorgular)}] {konu}: {sorgu} ...", flush=True)
            sonuc = ydl.extract_info(f"ytsearch{args.n}:{sorgu}", download=True) or {}
            satirlar = []
            for e in sonuc.get("entries") or []:
                if not e:
                    continue
                altyazi = sorted(p.name for p in HAM.glob(f"{e['id']}.*.json3"))
                satirlar.append({
                    "konu": konu, "sorgu": sorgu, "id": e["id"],
                    "baslik": e.get("title"), "kanal": e.get("channel"),
                    "sure_s": e.get("duration"), "izlenme": e.get("view_count"),
                    "gomulebilir": e.get("playable_in_embed"),
                    "altyazi": altyazi,
                })
                gom = "" if e.get("playable_in_embed") is not False else "  [GÖMÜLEMEZ]"
                print(f"     {'✓' if altyazi else '✗'} {e.get('title')}{gom}")
            with adaylar.open("a", encoding="utf-8") as f:
                for s in satirlar:
                    f.write(json.dumps(s, ensure_ascii=False) + "\n")
                # sonuç boş olsa da sorguyu "yapıldı" diye işaretle
                if not satirlar:
                    f.write(json.dumps({"konu": konu, "sorgu": sorgu, "id": None},
                                       ensure_ascii=False) + "\n")
            time.sleep(2)

    toplam = sum(1 for _ in HAM.glob("*.json3"))
    print(f"\nBitti. {toplam} altyazı dosyası: {HAM}")


if __name__ == "__main__":
    main()
