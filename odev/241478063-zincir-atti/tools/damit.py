"""Altyazıdan katalog üretir (çevrimdışı). Kullanım: python tools/damit.py <altyazı-klasörü>

Klasörde her video için yt-dlp ile alınmış <video_id>.json bulunur:
{"title", "channel", "license", "duration", "seg": [[saniye, metin], ...]}
Aralıklar altyazı okunarak elle seçildi; konuşma metni aralıktan otomatik kesilir.
"""
import json, sys
from pathlib import Path

V, F, P = "-TGavEHnngQ", "GjKfAyGkOkE", "McNUoVvXHts"
M, T, T2 = "ktb67uorYIE", "TT59_FVpp38", "lPNk4OPy6jw"
Z, Z2, K = "nDOSy2HfJz8", "pyJNLY0LtYM", "UUWxdLDS6xo"

# clip_id, video, başlangıç, bitiş, başlık, etiketler, anahtar kelime kuralları (boşluk = VE)
KLIPLER = [
 ("VITES_ESLESTIRME", V, 149, 201, "Hangi ön dişli hangi arka dişliyle kullanılır", ["vites", "ön dişli", "arka dişli", "rampa", "yokuş", "şehir içi"], ["hangi vites", "yokus vites", "rampa vites"]),
 ("VITES_CAPRAZ", V, 230, 268, "Çapraz zincir: büyük-büyük vites neden tehlikeli", ["çapraz zincir", "büyük dişli", "aktarıcı kırılması"], ["capraz", "buyuk buyuk"]),
 ("VITES_ON_SURTME", V, 268, 297, "Zincir ön aktarıcıya sürtüyor", ["zincir", "ön aktarıcı", "sürtme", "küçük dişli"], ["aktarici surt", "zincir surt"]),
 ("VITES_NE_ZAMAN", V, 384, 437, "Vites ne zaman değiştirilir, ne zaman değiştirilmez", ["vites değiştirme", "dururken", "pedala yüklenme"], ["dururken vites", "ne zaman vites", "durur vites"]),
 ("VITES_AYAR_BOZULMA", V, 476, 511, "Vites ayarı kullandıkça neden bozulur", ["vites ayarı", "tel esnemesi", "yeni bisiklet"], ["vites ayar bozul", "vites ayar kac"]),
 ("VITES_DUSME", V, 527, 564, "Düşmeden sonra vites ayarı tutmuyor", ["düşme", "çarpma", "kadro kulağı", "yamuk"], ["dustu vites", "dusme vites", "dustum vites", "kadro kulag"]),
 ("BAKIM_ARALIGI", V, 625, 662, "Zincir kaç kilometrede bir temizlenip yağlanır", ["bakım", "periyot", "kilometre", "zincir yağlama"], ["kac km", "kac kilometre", "ne siklik zincir"]),
 ("FREN_SURTME", "75CLDIra4gc", 61, 115, "Disk fren sürtüyor: kaliperi ortala", ["disk fren", "sürtme", "ses", "kaliper", "hidrolik"], ["fren surt", "disk surt", "balata surt"]),
 ("BALATA_PISTON", F, 156, 208, "Yeni balata sığsın diye pistonları geri itme", ["balata", "piston", "hidrolik fren", "balata sığmıyor"], ["piston", "balata sigm"]),
 ("BALATA_TAKMA", F, 344, 395, "Yeni balata nasıl takılır", ["balata değişimi", "balata takma", "yay", "pim"], ["balata tak", "balata degis"]),
 ("FREN_OTME", F, 242, 253, "Fren neden öter: balataya yağ bulaşması", ["fren ötmesi", "cıyaklama", "yağlı balata"], ["fren ot", "fren ciyak", "balata yag"]),
 ("PEDAL_TARAF", "FP-RR7FLnT0", 79, 117, "Sağ ve sol pedal nasıl ayırt edilir", ["pedal", "sağ", "sol", "L harfi", "R harfi"], ["pedal sag", "pedal sol", "pedal hangi"]),
 ("YAMA_SOLUSYON", P, 280, 331, "Solüsyonlu yama nasıl yapıştırılır", ["patlak lastik", "yama", "solüsyon", "yapıştırıcı"], ["solusyon", "lastik yama nasil", "lastik patla"]),
 ("YAMA_BEKLEME", P, 331, 379, "Yamadan sonra ne kadar beklenir", ["yama", "kuruma süresi", "bastırma"], ["yama bekle", "yama kuru", "yama dakika"]),
 ("YAMA_HAZIR", P, 379, 434, "Kendinden yapışkanlı yama", ["yama", "yapıştırıcısız", "hızlı yama"], ["yama yapiskanli", "yama yapistiricisiz", "yama solusyonsuz"]),
 ("YAMA_ESKI_LASTIK", P, 440, 486, "Eski iç lastikten yama yapma", ["yama", "eski iç lastik", "kendi yamam"], ["eski lastik yama"]),
 ("YOL_CANTASI", P, 636, 680, "Yola çıkarken yanına ne almalı", ["yedek iç lastik", "yama seti", "yol hazırlığı", "tur"], ["yanima al", "yanimda ne", "yola cikarken", "tur canta"]),
 ("MASA_TESPIT", M, 119, 147, "Maşada boşluk var mı, nasıl anlaşılır", ["maşa boşluğu", "tıkırtı", "gidon", "ön taraf oynuyor"], ["masa bosluk var", "masa bosluk anla"]),
 ("MASA_SIKMA", M, 395, 446, "Maşa boşluğu nasıl alınır", ["maşa boşluğu", "çektirme kapağı", "alyan"], ["masa bosluk al", "masa bosluk gider", "cektirme"]),
 ("GIDON_CIVATA", M, 485, 530, "Gidon boynu cıvataları hangi sırayla sıkılır", ["gidon boynu", "cıvata", "tork", "sıkma sırası"], ["gidon civata", "gidon vida", "gidon sik", "tork"]),
 ("TEL_GECIRME", T2, 229, 267, "Vites telini kıvırmadan geçirme", ["vites teli", "kıvrılma", "kablo"], ["tel kivr", "tel gecir"]),
 ("TEL_SOKME", T, 175, 216, "Eski vites teli koldan nasıl çıkarılır", ["vites teli", "vites kolu", "eski tel", "sökme"], ["vites tel cikar", "vites tel sok", "vites tel cikm"]),
 ("TEL_KESME", T, 230, 284, "Vites telini gerip kesme ve ucunu kapatma", ["vites teli", "gerginlik", "kablo kesici", "tel ucu"], ["tel kes", "tel gergin", "tel ucu", "tel dagil"]),
 ("ZINCIR_KUM", Z, 296, 325, "Zincirden çıtırtı geliyor: içinde kum kalmış", ["zincir sesi", "çıtırtı", "kum", "temizlik"], ["zincir citir", "zincir kum", "zincir hisir"]),
 ("ZINCIR_COZUCU", Z, 257, 296, "Yağlamadan önce çözücü kalmamalı", ["zincir temizliği", "yağ çözücü", "kimyasal"], ["cozucu", "zincir kimyasal"]),
 ("ZINCIR_DAMLATMA", Z, 683, 717, "Zinciri sökmeden damlatarak yağlama", ["zincir yağlama", "damla", "bakla", "sökmeden"], ["zincir yagla", "zincir damla"]),
 ("RUBLE_YAGLAMA", Z, 785, 811, "Ruble ve aynakol ayrıca yağlanır mı", ["ruble", "aynakol", "yağlama", "toz"], ["ruble yag", "aynakol yag", "disli yag"]),
 ("YAG_SECIMI", Z2, 125, 152, "Kuru hava yağı mı, ıslak hava yağı mı", ["zincir yağı", "kuru yağ", "ıslak yağ", "yaz", "kış"], ["hangi yag", "kuru yag", "islak yag"]),
 ("YIKAMA", Z2, 235, 259, "Çamurlu bisiklet nasıl temizlenir", ["yıkama", "çamur", "sünger", "su"], ["yika", "camur"]),
 ("FREN_KOLU", "jKgSWW5GeSs", 120, 145, "Fren kolu ele göre nasıl ayarlanır", ["fren kolu", "küçük el", "reach", "parmak yetişmiyor"], ["fren kol uzak", "fren parmak", "fren el yetis", "reach"]),
 ("PAS_SOKME", "Hh9voh-T-GM", 63, 90, "Limon tuzuyla pas sökme", ["pas", "paslı zincir", "limon tuzu"], ["pas", "pasli", "paslan", "limon tuz"]),
 ("SIVI_NASIL", "qr1NL1smNas", 56, 97, "Patlak önleyici sıvı nasıl çalışır", ["patlak önleyici", "sıvı", "delik"], ["onleyici sivi", "patlak onle"]),
 ("SIVI_MIKTAR", "eeQ4byo7NQo", 26, 52, "Bir lastiğe ne kadar patlak önleyici sıvı konur", ["patlak önleyici", "miktar", "ml", "Slime"], ["sivi kadar", "sivi ml", "slime"]),
 ("ILK_BAKIM", K, 433, 484, "Yeni bisiklet ilk 100 km'den sonra neden servise gider", ["yeni bisiklet", "ilk bakım", "servis", "akort"], ["yeni bisiklet bakim", "yeni bisiklet servis", "ilk bakim"]),
 ("SELE_GICIRTI", K, 276, 304, "Sele borusu gıcırtısı: gres sür", ["sele", "sele borusu", "gıcırtı", "çıtırtı", "gres"], ["sele gicir", "sele citir", "sele ses", "sele yag"]),
 ("TEKER_MANDALI", K, 240, 264, "Teker mandalı hangi tarafa takılır", ["teker mandalı", "quick release", "yön"], ["mandal"]),
 ("YEDEK_USTA", V, 564, 576, "Bunu en yakın bisikletçiye göster", ["yedek"], []),
]

def main(klasor):
    out = []
    for cid, vid, a, b, baslik, etiket, kural in KLIPLER:
        m = json.loads((Path(klasor) / f"{vid}.json").read_text(encoding="utf-8"))
        assert m["license"].startswith("Creative Commons") and 10 <= b - a <= 60 and b <= m["duration"], cid
        # Bir sonraki altyazı satırı klip bitmeden başlıyorsa bu klibe aittir.
        metin = " ".join(s.replace("\n", " ").strip() for t, s in m["seg"] if a - 0.6 <= t < b - 0.6)
        assert len(metin) > 40, cid
        out.append({"clip_id": cid, "title": baslik, "source_url": f"https://www.youtube.com/watch?v={vid}",
                    "start_s": a, "end_s": b, "channel": m["channel"].split(" | ")[0], "video_title": m["title"], "license": "CC BY",
                    "tags": etiket, "keywords": kural, "transcript": " ".join(metin.split())})
    assert len({c["clip_id"] for c in out}) == len(out)
    data = {"fallback_id": "YEDEK_USTA", "clips": out}
    hedef = Path(__file__).parent.parent / "catalog.json"
    hedef.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(len(out), "klip,", len({c["source_url"] for c in out}), "video")

main(sys.argv[1])
