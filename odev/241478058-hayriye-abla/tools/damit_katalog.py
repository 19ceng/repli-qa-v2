"""Damıtma 3. adım: elle seçilen aralıklardan catalog.json üretir.

Kullanım (proje klasöründe):
    python tools/damit_katalog.py

Okur : damitma/secim.json          elle seçilen klipler (aralık, başlık, etiket, anahtar kelime)
       damitma/embed_kontrol.json  video başlığı, kanal, gömülebilirlik
       damitma/ham/<id>.*.json3    zaman damgalı altyazılar (damit_ara.py indirdi)
       klipler/hayriye/<ID>.txt    kendi kayıtlarımızın metni
Yazar: catalog.json

Transkript, altyazıda [start_s, end_s) aralığında başlayan satırlardan kurulur.
Otomatik altyazı olduğu için yazım hataları olabilir; elle kontrol edilenler
README'deki damıtma paragrafında listelenmiştir.
"""
import json
import re
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
DAM = KOK / "damitma"
REPO_URL = ("https://github.com/suedaknl/repli-qa/blob/odev9/241478058-hayriye-abla/"
            "odev/241478058-hayriye-abla/")


def altyazi_satirlari(video_id: str) -> list[tuple[float, str]]:
    """Önce dilin orijinal otomatik altyazısı (tr-orig), yoksa tr."""
    for ek in ("tr-orig", "tr"):
        yol = DAM / "ham" / f"{video_id}.{ek}.json3"
        if yol.exists():
            veri = json.loads(yol.read_text(encoding="utf-8"))
            break
    else:
        sys.exit(f"Altyazı yok: {video_id} (önce tools/damit_ara.py çalıştırılmalı)")
    satirlar = []
    for olay in veri.get("events", []):
        metin = "".join(s.get("utf8", "") for s in olay.get("segs", []))
        metin = metin.replace("\n", " ").strip()
        if metin:
            satirlar.append((olay["tStartMs"] / 1000, metin))
    return satirlar


def transkript(video_id: str, bas: float, son: float) -> str:
    parca = [m for t, m in altyazi_satirlari(video_id) if bas <= t < son]
    metin = " ".join(parca)
    metin = re.sub(r"\[(Müzik|Music|Alkış)\]", "", metin)
    return re.sub(r"\s+", " ", metin).strip()


def main() -> None:
    secim = json.loads((DAM / "secim.json").read_text(encoding="utf-8"))
    embed = json.loads((DAM / "embed_kontrol.json").read_text(encoding="utf-8"))

    klipler = []
    for s in secim:
        k = {key: s[key] for key in ("clip_id", "kategori", "title", "tags", "keywords")}
        k["source_type"] = s["source_type"]
        if s["source_type"] == "youtube":
            vid = s["video_id"]
            bilgi = embed.get(vid) or {}
            if bilgi.get("gomulebilir") is False:
                sys.exit(f"{s['clip_id']}: {vid} gömülemiyor, başka video seçin")
            k["source_url"] = f"https://www.youtube.com/watch?v={vid}&t={s['start_s']}s"
            k["video_id"] = vid
            k["kanal"] = bilgi.get("kanal")
            k["kaynak_baslik"] = bilgi.get("baslik")
            k["start_s"], k["end_s"] = s["start_s"], s["end_s"]
            k["transcript"] = transkript(vid, s["start_s"], s["end_s"])
        else:
            k["source_url"] = REPO_URL + s["dosya"]
            k["dosya"] = s["dosya"]
            k["kanal"] = "Hayriye Abla (kendi kaydımız)"
            k["start_s"], k["end_s"] = s["start_s"], s["end_s"]
            txt = KOK / s["dosya"].replace(".mp4", ".txt")
            k["transcript"] = txt.read_text(encoding="utf-8").strip()
        for opsiyonel in ("safety_patterns", "fallback", "ui_only"):
            if opsiyonel in s:
                k[opsiyonel] = s[opsiyonel]
        klipler.append(k)

    katalog = {
        "version": 2,
        "karakter": {
            "ad": "Hayriye Abla",
            "rol": "Yurdun kantincisi. Cevap üretmez; derdine uyan gerçek videonun tam o "
                   "parçasını seçip oynatır.",
        },
        "clips": klipler,
    }
    (KOK / "catalog.json").write_text(
        json.dumps(katalog, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    cevap = [k for k in klipler if not k.get("ui_only")]
    yt = [k for k in cevap if k["source_type"] == "youtube"]
    print(f"catalog.json yazıldı: {len(cevap)} cevap klibi ({len(yt)} YouTube), "
          f"{len(klipler) - len(cevap)} arayüz klibi")


if __name__ == "__main__":
    main()
