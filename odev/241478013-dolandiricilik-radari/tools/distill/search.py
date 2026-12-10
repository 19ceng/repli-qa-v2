"""YouTube'da her vaka için aday video arar (yalnız meta veri, indirme yok)."""
import json
import sys
from pathlib import Path

import yt_dlp

OUT = Path(sys.argv[1])
QUERIES = {
    "kargo_sms": "sahte kargo sms dolandırıcılığı uyarı",
    "polis_savci": "kendini polis savcı olarak tanıtan telefon dolandırıcılığı",
    "banka_sifre": "banka çalışanı gibi arayıp şifre isteyen dolandırıcı",
    "oltalama": "oltalama phishing nedir nasıl korunulur türkçe",
    "sahte_site": "sahte alışveriş sitesi nasıl anlaşılır",
    "kapora_ilan": "ikinci el ilan kapora dolandırıcılığı",
    "yatirim_kripto": "yatırım dolandırıcılığı yüksek kazanç vaadi uyarı",
    "whatsapp_kod": "whatsapp hesabı çalınması 6 haneli kod dolandırıcılık",
    "tanidik_taklit": "whatsapp tanıdık taklidi para isteme dolandırıcılık",
    "edevlet_sms": "sahte e-devlet sms ceza vergi iadesi dolandırıcılık",
    "atm_kopyalama": "atm kart kopyalama düzeneği nasıl anlaşılır",
    "romantik": "internetten tanışma romantik dolandırıcılık",
    "is_ilani": "sahte iş ilanı evden çalışma dolandırıcılığı",
    "cekilis": "çekiliş kazandınız mesajı dolandırıcılık",
    "deepfake_ses": "yapay zeka ses taklidi dolandırıcılık",
    "dolandirildim": "dolandırıldım ne yapmalıyım ilk yapılacaklar",
    "qr_kod": "qr kod dolandırıcılığı",
    "uzaktan_erisim": "anydesk uzaktan erişim dolandırıcılığı",
    "kredi_borc": "borç kapatma kredi notu yükseltme dolandırıcılığı",
    "genel": "dolandırıcılardan korunma yolları polis uyarı",
}

opts = {"quiet": True, "extract_flat": True, "skip_download": True}
result = {}
with yt_dlp.YoutubeDL(opts) as ydl:
    for key, q in QUERIES.items():
        info = ydl.extract_info(f"ytsearch8:{q}", download=False)
        result[key] = [
            {"id": e["id"], "title": e.get("title"), "channel": e.get("channel") or e.get("uploader"), "duration": e.get("duration")}
            for e in info.get("entries", [])
        ]
        print(key, len(result[key]), file=sys.stderr)
OUT.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
