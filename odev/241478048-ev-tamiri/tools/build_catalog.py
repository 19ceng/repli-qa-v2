#!/usr/bin/env python3
"""Damıtma adım 3: elle seçilen aralıklardan catalog.json üretir.

Aralıklar (video, başlangıç, bitiş) altyazı okunarak elle seçildi (SEGMENTS).
Bu script her aralığın transkriptini altyazıdan keser, kanal ve video başlığını ekler.
Kullanım: py tools/build_catalog.py   (önce tools/yt_transcript.py ile altyazılar önbelleğe alınmış olmalı)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from yt_transcript import fetch  # noqa: E402

# Video meta verisi: id -> (kanal, orijinal başlık)
VIDEOS = {
    "rdfq_dMhqKY": ("Mynet", "Musluk contası nasıl değiştirilir?"),
    "KbWzr9cPzZU": ("Tingoo", "damlayan musluk tamiri"),
    "33kVYDtdXe8": ("Bıdık Amca", "TIKANAN KLOZETLERİNİZE BİR DAKİKALIK MÜTHİŞ ÇÖZÜM"),
    "CDdHonE7T3E": ("washing dishes", "Tıkalı lavabo nasıl açılır"),
    "DnGK-WRbYVw": ("onebeabi", "DUŞ BAŞLIĞI EN KOLAY NASIL TEMİZLENİR? | LIFE HACKS"),
    "WTHxOWphgAY": ("Pro Tesisat", "Peteklerin Havası Nasıl Alınır ?"),
    "7ZSoFh60b2M": ("Tesisatçı Genç", "Kalorifer Peteğinin Havası Nasıl Alınır | Isıtmayan Petek Havası Nasıl Alınır"),
    "9QCCVF71ggk": ("Recep Yaşa", "ECA proteus premix kombi resetleme, su basma, derece ayarlama"),
    "3nUoSYlvUXM": ("Fatih Bank Kombi ve Beyaz Eşya Servisi", "Kombi Neden Su Almaz? Sular Kesikse Değil :)"),
    "z7-5906HO54": ("Koyunlu Elektrik06", "Sigorta (şalter) Atıyor Ne Yapmalıyım? Kaçak Akım ve Otomat Sigorta Neden Atar"),
    "0n9gsK6eZ8g": ("Evinizin Ustası", "kaçak akım rolesi neden atar / kaçak akım sigorta attı"),
    "WhnuJ8Fo_UI": ("Kendin Yap (GAP YAPI)", "Ustaya Gerek Yok| Priz Nasıl Takılır| Kendin Yap"),
    "VwAVG9nTilE": ("USTA Tamirci Tuncay", "Avize Kablo Bağlantısı Komütatör Tesisatı Yoksa Nasıl Yapılır"),
    "8IukcJOTIKw": ("Benim Evim", "Duvara Dübel Nasıl Takılır? Pratik Plastik Dübel Nasıl Takılır."),
    "IJaNXxPu1rc": ("Benim Evim", "Dübel Deliği Kapatma. Duvardaki Büyük Delikler Nasıl Kapatılır?"),
    "RuEnSpt3544": ("RS DekoR", "Duvardaki Çatlak Nasıl Tamir Edilir?"),
    "UtlyMYznDWg": ("KanalD", "Boya yaparken rulo fırça nasıl kullanılmalı? | Ebru Ener ile Yeni Gibi"),
    "ADX0H8mRApc": ("Hypermiler", "Arçelik 7103 DY Çamaşır Makinesi Pompa Filtresi Kapağı Nasıl Açılır? Su Tahliyesi Nasıl Yapılır?"),
    "F-yzGJnwZZg": ("Arçelik", "Arçelik Imperium® Robo RS 3121 Robot Süpürge İlk Kullanıma Nasıl Hazırlanır?"),
    "hJzGf-wLm0k": ("Burak Erenel", "Arçelik RS 3121 Robot Süpürge Motor Değişimi"),
    "gf547BKQnbE": ("nasil.com", "DUVARDAKİ KÜF NASIL GEÇER? KÜF NEDEN OLUR? NASIL TEMİZLENİR?"),
}

# (clip_id, kategori, video, start, end, başlık, etiketler, anahtar kelimeler)
SEGMENTS = [
    # --- tesisat
    ("MUSLUK_CONTA_01", "tesisat", "rdfq_dMhqKY", 2, 60, "Kapalıyken damlatan musluğun contasını değiştirme",
     ["musluk", "damlatma", "conta", "vana"], ["musluk damla", "musluk damlat", "conta degis", "musluk conta", "damlayan musluk", "musluk su kaciriyor"]),
    ("BATARYA_KARTUS_01", "tesisat", "KbWzr9cPzZU", 0, 58, "Aç-kapa (kuğu) bataryada kartuş değişimi",
     ["batarya", "kartuş", "aç kapa musluk", "kuğu musluk"], ["kartus", "batarya", "ac kapa", "kugu", "tek kollu"]),
    ("KLOZET_TIKALI_01", "tesisat", "33kVYDtdXe8", 0, 58, "Tıkanan klozeti bidonla basınç vererek açma",
     ["klozet", "tuvalet", "tıkanıklık", "sifon gitmiyor"], ["klozet tika", "tuvalet tika", "klozet ac", "tuvalet gitmiyor", "klozet gitmiyor", "sifon cekmiyor"]),
    ("LAVABO_TIKALI_01", "tesisat", "CDdHonE7T3E", 2, 60, "Tıkalı lavabo giderini hortum ve basınçlı suyla açma",
     ["lavabo", "gider", "tıkanıklık", "evye"], ["lavabo tika", "gider tika", "lavabo su gitmiyor", "evye tika", "lavabo acma", "su asagi gitmiyor"]),
    ("DUS_KIREC_01", "tesisat", "DnGK-WRbYVw", 0, 45, "Kireçten tıkanan duş başlığını limon tuzuyla açma",
     ["duş başlığı", "kireç", "limon tuzu"], ["dus basligi", "dus kirec", "kirec", "dus az akiyor", "dus tika"]),
    ("PETEK_HAVA_01", "isitma", "WTHxOWphgAY", 10, 55, "Peteğin havasını purjörden alma",
     ["petek", "kalorifer", "radyatör", "purjör", "hava"], ["petek hava", "purjor", "petek yarisi", "petek ustu soguk", "petek ust soguk", "ustu soguk", "radyator hava"]),
    ("PETEK_ALT_SOGUK_01", "isitma", "7ZSoFh60b2M", 60, 91, "Peteğin alt kısmı ısınmıyorsa: hava değil, temizlik gerekir",
     ["petek", "alt kısmı soğuk", "petek temizliği", "balçık"], ["petek alti", "alt kismi isinmiyor", "petek temizl", "alti soguk"]),
    ("KOMBI_BASINC_01", "isitma", "9QCCVF71ggk", 47, 80, "Kombi su basıncı düştü: musluktan su basma (ideal ~2 bar)",
     ["kombi", "basınç", "bar", "su basma"], ["kombi basinc", "kombi su bas", "basinc dustu", "bar dustu", "kombi su ekle", "kombi su istiyor"]),
    ("KOMBI_SU_ALMIYOR_01", "isitma", "3nUoSYlvUXM", 1, 47, "Kombi su almıyorsa: şebeke basıncı ya da doldurma musluğu",
     ["kombi", "su almıyor", "doldurma musluğu"], ["kombi su almiyor", "su almiyor", "bar yukselmiyor", "ibre yukselmiyor", "doldurma muslugu"]),
    ("KOMBI_RESET_01", "isitma", "9QCCVF71ggk", 1, 33, "Kombi arıza verdi (ör. E01): reset ve derece ayarı",
     ["kombi", "reset", "arıza kodu", "E01"], ["kombi reset", "kombi ariza", "e01", "kombi hata", "kombi calismiyor", "kombi derece"]),
    # --- elektrik
    ("SIGORTA_ATIYOR_01", "elektrik", "z7-5906HO54", 104, 160, "Sigorta atıyor: fişleri çekip arızalı cihazı bulma",
     ["sigorta", "şalter", "elektrik kesildi"], ["sigorta at", "sigorta surekli at", "salter at", "sigorta tutmuyor", "sigorta kalkmiyor", "elektrik gitti", "sigorta inik"]),
    ("KACAK_AKIM_01", "elektrik", "0n9gsK6eZ8g", 15, 74, "Kaçak akım rölesi tutmuyor: sigortaları tek tek kaldırma",
     ["kaçak akım", "röle", "sigorta"], ["kacak akim", "kacak rolesi", "role at", "role tutmuyor"]),
    ("PRIZ_DEGISTIRME_01", "elektrik", "WhnuJ8Fo_UI", 7, 55, "Sıva altı prizi sökme (önce elektriği kontrol et)",
     ["priz", "priz değiştirme", "kontrol kalemi"], ["priz degis", "priz sok", "priz tak", "priz kirildi", "priz yandi", "priz gevsek"]),
    ("PRIZ_KABLO_01", "elektrik", "WhnuJ8Fo_UI", 82, 136, "Prizde kablo bağlantısı: sarı-yeşil topraklama ortaya",
     ["priz", "kablo renkleri", "topraklama"], ["priz kablo", "topraklama", "sari kablo", "sari yesil kablo", "kablo renk", "faz notr"]),
    ("AVIZE_BAGLANTI_01", "elektrik", "VwAVG9nTilE", 85, 140, "Avize bağlantısı: tavanda iki kablo, avizede üç kablo",
     ["avize", "lamba", "faz", "nötr"], ["avize", "lamba tak", "tavan kablo", "avize bagla", "komutator", "avize kablo"]),
    # --- duvar / boya
    ("DUBEL_01", "duvar", "8IukcJOTIKw", 0, 55, "Duvara dübel takma: dübel ile matkap ucu aynı ölçü",
     ["dübel", "matkap ucu", "duvara asma"], ["dubel tak", "dubel nasil", "duvara as", "matkap ucu", "tablo as", "duvara monte"]),
    ("DUBEL_GEVSEK_01", "duvar", "8IukcJOTIKw", 88, 132, "Dübel boşta dönüyor / delik büyük: kürdanla sıkılaştırma",
     ["dübel", "gevşek", "boşta dönüyor", "kürdan"], ["dubel gevsek", "dubel donuyor", "dubel bosta", "dubel cikti", "delik buyuk", "dubel tutmuyor"]),
    ("DUVAR_DELIK_01", "duvar", "IJaNXxPu1rc", 43, 100, "Duvardaki dübel deliğini katı harçla tek seferde kapatma",
     ["duvar deliği", "dübel deliği", "derz", "harç"], ["delik kapat", "duvardaki delik", "dubel delik", "civi deligi", "delik doldur"]),
    ("DUVAR_CATLAK_01", "duvar", "RuEnSpt3544", 16, 76, "Duvar/tavan çatlağı: derz bandı + alçı ile kalıcı tamir",
     ["çatlak", "derz bandı", "alçı", "tavan"], ["catlak", "duvar catla", "tavan catla", "derz bandi", "alci"]),
    ("BOYA_RULO_01", "duvar", "UtlyMYznDWg", 16, 65, "Rulo ile boya: ne çok ince ne çok kalın",
     ["boya", "rulo", "duvar boyama"], ["boya", "rulo", "duvar boya", "badana", "boya pütür", "boya kapatmiyor"]),
    ("KUF_TEMIZLIK_01", "duvar", "gf547BKQnbE", 59, 108, "Duvardaki küfü çamaşır suyu karışımıyla temizleme",
     ["küf", "rutubet", "çamaşır suyu", "duvar"], ["kuf temizl", "kuf nasil", "kuf gecmiyor", "duvarda kuf", "kararma", "siyah leke"]),
    ("KUF_NEDEN_01", "duvar", "gf547BKQnbE", 14, 59, "Küf neden olur: nem, terleme ve havalandırma",
     ["küf", "nem", "terleme", "havalandırma"], ["kuf neden", "rutubet neden", "duvar terli", "nem", "kuf olusuyor"]),
    # --- beyaz eşya (modele özel)
    ("ARCELIK_7103DY_POMPA_01", "beyaz-esya", "ADX0H8mRApc", 15, 67, "Arçelik 7103 DY çamaşır makinesi su boşaltmıyor: pompa filtresini açma",
     ["Arçelik 7103 DY", "çamaşır makinesi", "pompa filtresi", "su tahliyesi"],
     ["pompa filtre", "pompa temizl", "pompa kapag", "tahliye filtre", "tahliye pompa", "su bosalt", "su atmiyor", "su tahliye", "alt kapak", "filtre temizl"]),
    ("ARCELIK_RS3121_KURULUM_01", "beyaz-esya", "F-yzGJnwZZg", 8, 66, "Arçelik RS 3121 robot süpürge kurulumu: fırçalar, şarj istasyonu, ilk kullanım",
     ["Arçelik RS 3121", "robot süpürge", "kurulum", "şarj istasyonu"],
     ["kurul", "kurma", "kurar", "kuraca", "montaj", "ilk kullan", "hazirla", "sarj istasyon", "yan firca tak"]),
    ("ARCELIK_RS3121_MOTOR_01", "beyaz-esya", "hJzGf-wLm0k", 368, 428, "Arçelik RS 3121 robot süpürge tamiri: motoru çıkarıp yenisini takma",
     ["Arçelik RS 3121", "robot süpürge", "motor", "tamir"],
     ["motor", "motor degis", "motor ariza", "cekmiyor", "emmiyor", "emis", "supurmuyor", "cekis"]),
    # --- fallback (katalogdaki gerçek parçalar)
    ("FALLBACK_BELIRSIZ", "sistem", "z7-5906HO54", 0, 28, "Önce arızanın şeklini tespit etmek gerekir",
     ["belirsiz"], []),
    ("FALLBACK_KAPSAM_DISI", "sistem", "WTHxOWphgAY", 62, 100, "Bu iş donanımlı, eğitimli kişilerin işi",
     ["kapsam dışı", "uzman"], []),
]


# Modele özel klipler: yalnızca sorudaki model kodu desenle tutarsa oynar (router.model_ok).
# "7103" ya da "7103 DY" kabul; ardından gelen başka kısa kod (7103 H, 7103 YD...) farklı modeldir, reddedilir.
MODELS = {
    "ARCELIK_7103DY_POMPA_01": {
        "label": "Arçelik 7103 DY",
        "device": "makin[ae]",
        "pattern": r"\b7103 ?dy\b|\b7103\b(?! (?!(?:su|ne|de|da|te|mi|ve|bu|cok|alt|var)\b)[a-z]{1,3}\b)",
    },
    "ARCELIK_RS3121_KURULUM_01": {"label": "Arçelik RS 3121", "device": "robot|supurge", "pattern": r"\b(?:rs ?)?3121\b"},
    "ARCELIK_RS3121_MOTOR_01": {"label": "Arçelik RS 3121", "device": "robot|supurge", "pattern": r"\b(?:rs ?)?3121\b"},
}

# Türkçe altyazısı olmayan videolar: metin elle yazıldı. "ekran" = videodaki ekran yazıları, "gozlem" = görüntünün tarifi.
MANUAL_TEXT = {
    "ARCELIK_RS3121_KURULUM_01": ("ekran", "Koruyucu süngerleri çıkarın. Yan fırçaları yerleştirin. Şarj istasyonunu wi-fi cihazına yakın bir yere "
                                  "konumlandırın. Şarj ünitesinin etrafında boş alan bırakın (yanlarda 1 m, önde 2 m). Yerden engelleri kaldırın. "
                                  "Yere kadar uzanan perdeleri kaldırın. Robot süpürgeniz kullanıma hazırdır."),
    "ARCELIK_RS3121_MOTOR_01": ("gozlem", "Alt kapağı ve kartı açılmış robotta motorun bulunduğu siyah ünite yuvasından çıkarılıyor; "
                                "kablolu motor elde gösterilip yuvaya yeniden oturtuluyor."),
}

# Hazır kurulum animasyonu: MP4 dışarıda yapıldı (credit), adımlar SABİT. at = adımın animasyondaki saniyesi.
ANIMATIONS = {
    "ARCELIK_RS3121_KURULUM_01": {"src": "web/rs3121_kurulum.mp4", "credit": "Astra (yapay zekâ) ile hazırlandı", "duration_s": 44, "steps": [
        {"at": 9, "title": "Koruyucu süngerleri çıkar", "text": "Tamponun iki yanındaki süngerleri çekip al."},
        {"at": 13, "title": "Yan fırçaları tak", "text": "Robotu ters çevir, iki yan fırçayı yuvalarına bastırarak oturt."},
        {"at": 18, "title": "İstasyona yer aç", "text": "Duvar dibine, Wi-Fi'ye yakın koy. Yanlarda 1 m, önde 2 m boş kalsın."},
        {"at": 23, "title": "Adaptörü bağla", "text": "Kabloyu şarj istasyonuna tak, fişi prize sok."},
        {"at": 28, "title": "Robotu istasyona yerleştir", "text": "Robotu istasyonun önüne getirip üzerine oturt."},
        {"at": 35, "title": "Yeri hazırla", "text": "Yerdeki kablo ve oyuncakları topla, yere değen perdeyi kaldır."},
    ]},
}

# Belirsiz sorularda gösterilen SABİT triyaj ağacı (önceden yazıldı; soru anında üretilmez)
TRIAGE = {
    "question": "Sorun evin neresinde?",
    "options": [
        {"label": "Banyo / tuvalet", "keys": ["banyo", "tuvalet", "klozet", "dus", "wc"], "question": "Banyoda ne oluyor?", "options": [
            {"label": "Musluk kapalıyken damlatıyor", "clip_id": "MUSLUK_CONTA_01"},
            {"label": "Tek kollu batarya su kaçırıyor", "clip_id": "BATARYA_KARTUS_01"},
            {"label": "Klozet tıkandı, su gitmiyor", "clip_id": "KLOZET_TIKALI_01"},
            {"label": "Duştan su az / dağınık akıyor", "clip_id": "DUS_KIREC_01"},
            {"label": "Köşelerde siyah küf var", "clip_id": "KUF_TEMIZLIK_01"}]},
        {"label": "Mutfak", "keys": ["mutfak", "evye", "bulasik"], "question": "Mutfakta ne oluyor?", "options": [
            {"label": "Lavabodan su aşağı gitmiyor", "clip_id": "LAVABO_TIKALI_01"},
            {"label": "Musluk damlatıyor", "clip_id": "MUSLUK_CONTA_01"},
            {"label": "Bir cihazı takınca sigorta atıyor", "clip_id": "SIGORTA_ATIYOR_01"}]},
        {"label": "Kombi / kalorifer", "keys": ["kombi", "kalorifer", "petek", "isitma", "radyator"], "question": "Isıtmada ne oluyor?", "options": [
            {"label": "Kombi basıncı düştü (1 barın altı)", "clip_id": "KOMBI_BASINC_01"},
            {"label": "Musluğu açıyorum ama basınç yükselmiyor", "clip_id": "KOMBI_SU_ALMIYOR_01"},
            {"label": "Kombi arıza kodu verdi / çalışmıyor", "clip_id": "KOMBI_RESET_01"},
            {"label": "Peteğin üstü soğuk", "clip_id": "PETEK_HAVA_01"},
            {"label": "Peteğin altı soğuk", "clip_id": "PETEK_ALT_SOGUK_01"}]},
        {"label": "Elektrik", "keys": ["elektrik", "priz", "sigorta", "lamba", "avize", "isik"], "question": "Elektrikte ne oluyor?", "options": [
            {"label": "Sigorta atıyor", "clip_id": "SIGORTA_ATIYOR_01"},
            {"label": "Kaçak akım rölesi tutmuyor", "clip_id": "KACAK_AKIM_01"},
            {"label": "Priz kırıldı / değişecek", "clip_id": "PRIZ_DEGISTIRME_01"},
            {"label": "Priz kablolarını bağlayamıyorum", "clip_id": "PRIZ_KABLO_01"},
            {"label": "Avize / lamba takacağım", "clip_id": "AVIZE_BAGLANTI_01"}]},
        {"label": "Duvar / tavan", "keys": ["duvar", "tavan", "siva", "boya"], "question": "Duvarda ne oluyor?", "options": [
            {"label": "Bir şey asacağım, dübel lazım", "clip_id": "DUBEL_01"},
            {"label": "Dübel boşta dönüyor", "clip_id": "DUBEL_GEVSEK_01"},
            {"label": "Delikleri kapatmak istiyorum", "clip_id": "DUVAR_DELIK_01"},
            {"label": "Çatlak oluştu", "clip_id": "DUVAR_CATLAK_01"},
            {"label": "Boyayacağım / boya pütür oldu", "clip_id": "BOYA_RULO_01"},
            {"label": "Duvar terliyor, kararıyor", "clip_id": "KUF_NEDEN_01"}]},
    ],
    # Çok anlamlı belirtiler: adayları önceden yazılmış tek soruyla daralt (LLM emin değilse devreye girer)
    "symptoms": [
        {"keys": ["su kacir", "su siz", "damla", "su akit", "su geliyor"], "question": "Su tam olarak nereden geliyor?", "options": [
            {"label": "Musluğun ağzından damlıyor", "clip_id": "MUSLUK_CONTA_01"},
            {"label": "Tek kollu bataryanın gövdesinden", "clip_id": "BATARYA_KARTUS_01"},
            {"label": "Kombinin altından / basınç düşüyor", "clip_id": "KOMBI_BASINC_01"},
            {"label": "Duvar ya da tavan nemli, kararıyor", "clip_id": "KUF_NEDEN_01"}]},
        {"keys": ["isinmiyor", "soguk", "sicak su yok", "isitmiyor"], "question": "Ne ısınmıyor?", "options": [
            {"label": "Peteğin üstü soğuk", "clip_id": "PETEK_HAVA_01"},
            {"label": "Peteğin altı soğuk", "clip_id": "PETEK_ALT_SOGUK_01"},
            {"label": "Kombi basıncı düşük", "clip_id": "KOMBI_BASINC_01"},
            {"label": "Kombi arıza veriyor, hiç yanmıyor", "clip_id": "KOMBI_RESET_01"}]},
        {"keys": ["tikan", "gitmiyor", "tasiyor", "su birik"], "question": "Nerede su gitmiyor?", "options": [
            {"label": "Mutfak / banyo lavabosu", "clip_id": "LAVABO_TIKALI_01"},
            {"label": "Klozet", "clip_id": "KLOZET_TIKALI_01"},
            {"label": "Duş başlığından su az geliyor", "clip_id": "DUS_KIREC_01"}]},
        {"keys": ["elektrik git", "elektrik kes", "isik yok", "atiyor", "kesiliyor"], "question": "Panoda hangisi indi?", "options": [
            {"label": "Bir cihazı takınca sigorta iniyor", "clip_id": "SIGORTA_ATIYOR_01"},
            {"label": "Kaçak akım rölesi iniyor, kalkmıyor", "clip_id": "KACAK_AKIM_01"}]},
        {"keys": ["leke", "karar", "nem", "kuf"], "question": "Lekeyi ne yapmak istiyorsun?", "options": [
            {"label": "Temizlemek", "clip_id": "KUF_TEMIZLIK_01"},
            {"label": "Neden oluştuğunu anlamak", "clip_id": "KUF_NEDEN_01"}]},
        {"keys": ["asamiyorum", "duvara as", "vida tutmuyor", "dubel"], "question": "Duvarda durum ne?", "options": [
            {"label": "Yeni dübel takacağım", "clip_id": "DUBEL_01"},
            {"label": "Dübel boşta dönüyor", "clip_id": "DUBEL_GEVSEK_01"},
            {"label": "Eski delikleri kapatacağım", "clip_id": "DUVAR_DELIK_01"}]},
    ],
}


def cut(rows: list[dict], start: float, end: float) -> str:
    words = [r["text"].replace("\n", " ").strip() for r in rows if start - 0.5 <= r["start"] < end - 0.3]
    return " ".join(w for w in words if w and not w.startswith("[")).replace("  ", " ")


def main():
    clips = []
    for cid, cat, vid, s, e, title, tags, kws in SEGMENTS:
        ch, vt = VIDEOS[vid]
        clip = {"clip_id": cid, "category": cat, "title": title,
                "source_url": f"https://www.youtube.com/watch?v={vid}", "video_id": vid,
                "channel": ch, "video_title": vt, "start_s": s, "end_s": e,
                "transcript": MANUAL_TEXT[cid][1] if cid in MANUAL_TEXT else cut(fetch(vid), s, e), "tags": tags, "keywords": kws}
        if cid in MANUAL_TEXT:
            clip["transcript_source"] = MANUAL_TEXT[cid][0]
        if cid in ANIMATIONS:
            clip["animation"] = ANIMATIONS[cid]
        if cid in MODELS:
            clip["model"] = MODELS[cid]
        if cid.startswith("FALLBACK_"):
            clip["fallback"] = True
        clips.append(clip)
    catalog = {
        "version": 1,
        "domain": "Ev Tamiri Acil Hattı",
        "fallbacks": {"unsure": "FALLBACK_BELIRSIZ", "offtopic": "FALLBACK_KAPSAM_DISI", "guard": "FALLBACK_KAPSAM_DISI"},
        "clips": clips,
        "triage": TRIAGE,
    }
    out = ROOT / "catalog.json"
    out.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    n = sum(1 for c in clips if not c.get("fallback"))
    print(f"catalog.json: {n} yanıt + {len(clips) - n} fallback klibi")


if __name__ == "__main__":
    main()
