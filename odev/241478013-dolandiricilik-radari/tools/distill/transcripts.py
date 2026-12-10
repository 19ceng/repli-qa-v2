"""Seçili adayların Türkçe transkriptlerini (zaman damgalı) çeker + embed izni kontrolü."""
import json
import sys
import time
from pathlib import Path

import yt_dlp
from youtube_transcript_api import YouTubeTranscriptApi

PICKS = {
    "kargo_sms": ["p7ABx6AB7jo", "jdjiYC93CyI"],
    "polis_savci": ["6aSrp2l8lZo", "znzrUdkEVVE"],
    "banka_kod": ["BW8RYxD07wo", "sSeiXhJMUFs"],
    "oltalama": ["TYP2TcJejik", "pEI90ctgVDs"],
    "sahte_site": ["Gs8Sqdw_Ktk", "V4ysZQTv1Vw"],
    "kapora_ilan": ["yjA4BOQx2HE", "9JrEIduaqoQ"],
    "yatirim": ["iVHYZil2ubg", "kPd9fdttYXI"],
    "whatsapp_kod": ["YN3aICBQsKc", "XBOBB6TJsVA"],
    "tanidik_taklit": ["_FVZ_xjTxuk", "nnf8FHiq42o"],
    "edevlet": ["XomOdtcJXCM", "NfaQuIFQP_k"],
    "atm": ["rchcIpfPlD8", "Y4Ei6nHhKnc"],
    "romantik": ["UPdUz19_eKk", "NsQyD-8W8sY"],
    "is_ilani": ["ssW49hWZ1bg", "P-b_pe9K4TY"],
    "cekilis": ["vLq24A-8ngs", "Tupqrt4afc0"],
    "ses_taklidi": ["zwDbFVqSNsE", "eL4kz9l2AuE"],
    "dolandirildim": ["71Z6XPai4Ac", "ZfA2mu_ahns"],
    "qr_kod": ["WvONJ6yGGCI", "0nt8GiIEFoI"],
    "uzaktan_erisim": ["cLzrJ2HB6lw"],
    "icra_sms": ["rtZvIKD5rMg", "8bxr4XlZ8NM"],
    "sessiz_arama": ["nDatIR3aHvY"],
    "genel": ["VkeTH4wA5jw", "wpzmo9i1MdU"],
}

out_dir = Path(sys.argv[1])
out_dir.mkdir(exist_ok=True)
api = YouTubeTranscriptApi()
meta = {}
with yt_dlp.YoutubeDL({"quiet": True, "skip_download": True}) as ydl:
    for intent, ids in PICKS.items():
        for vid in ids:
            path = out_dir / f"{vid}.json"
            if path.exists():
                continue
            try:
                info = ydl.extract_info(f"https://www.youtube.com/watch?v={vid}", download=False)
                m = {"intent": intent, "title": info.get("title"), "channel": info.get("channel"),
                     "duration": info.get("duration"), "embed": info.get("playable_in_embed")}
            except Exception as e:
                m = {"intent": intent, "error": str(e)[:120]}
            try:
                tr = api.fetch(vid, languages=["tr"])
                m["segments"] = [{"s": round(x.start, 1), "d": round(x.duration, 1), "t": x.text} for x in tr]
            except Exception as e:
                m["transcript_error"] = type(e).__name__
            path.write_text(json.dumps(m, ensure_ascii=False), encoding="utf-8")
            print(intent, vid, "embed=", m.get("embed"), "segs=", len(m.get("segments", [])), m.get("transcript_error", ""), flush=True)
            time.sleep(1.0)
