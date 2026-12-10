"""Başlangıç/bitiş cümlelerinden klip aralıklarını (start_s, end_s) ve transkripti hesaplar."""
import json
import math
import re
import sys
from pathlib import Path

TR = Path(sys.argv[1])
OUT = Path(sys.argv[2])

# clip_id, video, başlangıç cümlesi, bitiş cümlesi
CUTS = [
    ("KARGO_SMS_01", "jdjiYC93CyI", "Sekizinci sırada hemen hemen", "zaten çok düşük"),
    ("KARGO_SMS_02", "p7ABx6AB7jo", "Sabah 9'da telefonuna", "Bekleyen zaten tıklıyor"),
    ("ICRA_SMS_01", "jdjiYC93CyI", "Yedinci sırada insanları", "resmi kanallardan yaparsınız"),
    ("EDEVLET_SAHTE_01", "XomOdtcJXCM", "Kısa mesajlara link tuzağı", "Devamında link gönderiyorlar"),
    ("EDEVLET_YAS_01", "jdjiYC93CyI", "1 Kasım'da başlayan", "banka şifreniz kadar değerlidir"),
    ("POLIS_SAVCI_01", "6aSrp2l8lZo", "Onlarca haber bir o kadar", "yollarla almış oluyorlar"),
    ("POLIS_SAVCI_02", "jdjiYC93CyI", "Üçüncü sırada özellikle yaşlıları", "para veya altın istemez"),
    ("BANKA_ARAMA_01", "jdjiYC93CyI", "Telefon çalıyor. Bankanızın", "kendiniz arayın"),
    ("BANKA_MOBIL_ONAY_01", "BW8RYxD07wo", "Dolandırıcılar telefonla kurdukları", "şeklinde bir dönüş yapıyorlar"),
    ("OLTALAMA_01", "TYP2TcJejik", "Peki bir linkin ya da sitenin sahte", "kilit simgesi olur"),
    ("SAHTE_SITE_01", "Gs8Sqdw_Ktk", "Üçüncü adım, adres çubuğundaki", "gerçek sahibi başkası olabilir"),
    ("SAHTE_SITE_02", "Gs8Sqdw_Ktk", "Son adım, ödemeyi kime", "tehlike işaretidir"),
    ("KAPORA_01", "jdjiYC93CyI", "9. sırada ikinci el", "güvenli ödeme sistemini kullanın"),
    ("ODEME_ISTE_01", "yjA4BOQx2HE", "Normal bir para transferinde", "gelen ödeme olarak yorumlayabiliyorsunuz"),
    ("YATIRIM_01", "iVHYZil2ubg", "Aslında bu dolandırıcılık tipini", "yeterli bilgi bulamadığınız da"),
    ("YATIRIM_02", "jdjiYC93CyI", "Sosyal medyada bir reklam görüyorsunuz", "Size gönderilen linkten değil"),
    ("WHATSAPP_KOD_01", "jdjiYC93CyI", "5. sırada bir hesabı", "hemen uyarabilirsiniz"),
    ("WHATSAPP_KOD_02", "_FVZ_xjTxuk", "Sabah bu kez teyzenden", "hesaba girilemez"),
    ("TANIDIK_PARA_01", "_FVZ_xjTxuk", "Annene bu mesaj gelirse", "eski numarasından ara"),
    ("TANIDIK_PARA_02", "nnf8FHiq42o", "Daha da önemlisi WhatsApp'tan", "şikayetçi olun"),
    ("SES_TAKLIDI_01", "jdjiYC93CyI", "Telefonunuza bir sesli mesaj", "kanıtı değil"),
    ("SES_TAKLIDI_02", "_FVZ_xjTxuk", "Gece yarısı senin telefonun", "bildiğin numarasından ara"),
    ("ATM_KOPYALAMA_01", "Y4Ei6nHhKnc", "Sadece bu da değil, şifre için", "kesinlikle sallanmaz"),
    ("KART_KOPYALAMA_01", "rchcIpfPlD8", "kendi kredi kartını", "hesapları"),
    ("ROMANTIK_01", "UPdUz19_eKk", "Sosyal medya üzerinden tanışıyor", "takip"),
    ("IS_ILANI_01", "ssW49hWZ1bg", "Dolandırıcılar bu aşamada kimlik", "Bu bir sistem testidir"),
    ("HESAP_KIRALAMA_01", "jdjiYC93CyI", "10. sırada dolandırılan değil", "zor durumda bırakabilir"),
    ("CEKILIS_01", "jdjiYC93CyI", "Bu yöntemin bir de çekiliş", "Bu kadar basit"),
    ("QR_KOD_01", "jdjiYC93CyI", "Birincisi, sahte QR kod", "okutmayın"),
    ("SAHTE_MUSTERI_HIZMETLERI_01", "jdjiYC93CyI", "İkincisi, sahte müşteri hizmetleri", "uygulamasından alın"),
    ("DOLANDIRILDIM_01", "jdjiYC93CyI", "Peki ya geç kaldıysanız", "IBAN bilgisini kaydedin"),
    ("FALLBACK_GENEL", "jdjiYC93CyI", "Bütün videoyu beş kurala", "kendiniz arayın. Ve beş"),
]


def build(vid):
    m = json.loads((TR / f"{vid}.json").read_text(encoding="utf-8"))
    text, owners = "", []
    for i, s in enumerate(m["segments"]):
        piece = re.sub(r"\s+", " ", s["t"].replace(">>", " ")).strip() + " "
        text += piece
        owners += [i] * len(piece)
    return m, text, owners


cache, out, problems = {}, [], []
for cid, vid, a, b in CUTS:
    if vid not in cache:
        cache[vid] = build(vid)
    m, text, owners = cache[vid]
    i = text.find(a)
    j = text.find(b, i)
    if i < 0 or j < 0:
        problems.append(f"{cid}: cümle bulunamadı ({'başlangıç' if i < 0 else 'bitiş'})")
        continue
    j += len(b)
    s0, s1 = m["segments"][owners[i]], m["segments"][owners[j - 1]]
    start = math.floor(s0["s"])
    end = math.ceil(s1["s"] + s1["d"])
    dur = end - start
    transcript = re.sub(r"\[(müzik|Müzik)\]", "", text[i:j]).strip()
    transcript = re.sub(r"\s+", " ", transcript)
    out.append({"clip_id": cid, "video_id": vid, "channel": m["channel"], "video_title": m["title"],
                "start_s": start, "end_s": end, "duration": dur, "transcript": transcript})
    flag = "" if 10 <= dur <= 60 else "  <-- SÜRE DIŞI"
    print(f"{cid:<28} {vid} {start:>4}-{end:<4} ({dur:>2}s){flag}")
OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("\n".join(problems) or "tüm cümleler bulundu")
