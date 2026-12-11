# -*- coding: utf-8 -*-
"""Katalogu damıtır: elle seçilen aralıklar + YouTube altyazısı -> catalog.json

Altyazılar bir kez indirilir ve araclar/altyazi/ altında tutulur (repoya girmez):
  pip install youtube-transcript-api && python araclar/damit.py
"""
import json, re
from pathlib import Path

KOK = Path(__file__).resolve().parent
ALTYAZI = KOK / "altyazi"

# video kimliği: (kanal, toplam süre sn)
VIDEO = {
    "qUmNqA8ks8c": ("Hasan Yavuz", 307), "5Jwc5OTNd0c": ("Havas Robotic", 1813),
    "2bdqX7omRpE": ("ARIA VOSS CLASSICAL (Drone Akademi)", 500), "3HBBTnlOL6U": ("Neden Böyle?", 500),
    "YE6uml6M-rQ": ("Uçmak İstiyorum", 362), "O6XedUh_pvM": ("Süleyman Kırkpınar", 720),
    "y9ZfPGg7ews": ("Dron Rehberi", 553), "UqypuzyEYo8": ("Drone Fabrika", 221),
    "bqKYmz-s9L0": ("Mertcan Şimşir", 520), "f8En2PA9CPM": ("Dersimiz Bilişim", 678),
    "FHuQ1O4s_vA": ("Muhammet Emin Ayhan", 510), "91MhgdJt5vs": ("Mertcan Şimşir", 1454),
    "FBiEllbRIVk": ("Havas Robotic", 658),
}

# clip_id, video, başlangıç, bitiş, başlık, etiketler, kesin anahtar ifadeler (ön katman için)
K = [
 ("FALLBACK_01","qUmNqA8ks8c",22,54,"Yedek klip: bu soruya uygun parça yok","konu dışı, anlamsız soru, saldırı, katalogda yok",""),
 ("DRONE_NEDIR","qUmNqA8ks8c",22,54,"Drone nedir, kaç çeşidi var?","drone çeşitleri, quadcopter, rotor sayısı","drone nedir;drone cesit"),
 ("HAVADA_KALMA","qUmNqA8ks8c",55,78,"Drone nasıl havada kalır?","motor, pervane, havayı aşağı itme, saat yönü, uçuş prensibi","drone nasil uc;havada kal;havada dur"),
 ("PERVANE_TERS_DONER","qUmNqA8ks8c",104,141,"Pervaneler neden ters yönlere döner?","açısal momentum, denge, motor yönü, kendi etrafında dönmez","pervane ters;motor ters"),
 ("YAW_DONUS","qUmNqA8ks8c",142,198,"Drone kendi ekseninde nasıl döner? (yaw)","sağa sola dönme, yaw, motor hızı, eksen","yaw;kendi ekseninde;kendi etrafinda"),
 ("ILERI_GERI","qUmNqA8ks8c",198,245,"Drone ileri ve geri nasıl gider? (pitch)","öne eğilme, pitch, ileri geri hareket","pitch;ileri git;ileri geri;one egil"),
 ("YANA_YATMA","qUmNqA8ks8c",245,293,"Drone sağa sola nasıl yatar, kalkıp iner? (roll)","yuvarlanma, roll, yana yatma, kalkış, iniş","roll;yana yat"),
 ("PERVANE_YONU","5Jwc5OTNd0c",122,181,"Pervanenin yönü nasıl anlaşılır? (CW / CCW)","pervane takma, R harfi, saat yönü, cw, ccw","pervane yon;pervane tak;cw;ccw"),
 ("RTH_NEDIR","2bdqX7omRpE",0,28,"Eve dönüş (RTH) nedir?","return to home, otomatik dönüş, rth","rth nedir;eve donus nedir;return to home"),
 ("RTH_HOME_POINT","2bdqX7omRpE",34,66,"Eve dönüş noktası (home point) ve GPS","home point, gps, kalkış noktası, konum kaydı","home point;drone gps"),
 ("SINYAL_KAYBI","2bdqX7omRpE",93,121,"Kumanda sinyali koparsa ne olur?","sinyal kaybı, bağlantı kopması, kumanda çekmiyor, failsafe","kumanda cekm;sinyal kop;sinyal kayb;baglanti kop;sinyal git"),
 ("BATARYA_AZALDI","2bdqX7omRpE",121,144,"Uçarken batarya azalırsa ne olur?","düşük batarya, pil bitiyor, otomatik dönüş","batarya azal;pil azal;pil bit;batarya bit;dusuk batarya"),
 ("RTH_YUKSEKLIK","2bdqX7omRpE",144,169,"Eve dönüş yüksekliği kaç olmalı?","rth irtifası, ağaç, bina, engele çarpma","rth yukseklik;donus yukseklik"),
 ("RUZGAR","2bdqX7omRpE",302,333,"Rüzgarlı havada dönüş ve pil planı","rüzgar, hava durumu, enerji, dönüş süresi","drone ruzgar;ruzgarli hava"),
 ("KALDIRMA_KUVVETI","3HBBTnlOL6U",87,141,"Kanat nasıl kaldırma kuvveti üretir?","kaldırma kuvveti, kanat, basınç farkı, newton, sabit kanat","kaldirma kuvvet;kanat nasil"),
 ("STALL","3HBBTnlOL6U",162,200,"Hücum açısı ve stall nedir?","stall, tutunma kaybı, hücum açısı, perdövites","stall;hucum aci;tutunma kayb"),
 ("HIZ_KALDIRMA","3HBBTnlOL6U",200,227,"Hız kaldırma kuvvetini nasıl etkiler?","hızın karesi, kalkış hızı, pist","kalkis hiz;hizin kare"),
 ("FLAP","3HBBTnlOL6U",227,254,"Flap ne işe yarar?","flap, slat, düşük hız, iniş kalkış","flap;slat"),
 ("MOTOR_DURURSA","3HBBTnlOL6U",410,446,"Uçağın motoru havada durursa ne olur?","motor arızası, süzülme, planör, acil iniş","motor dur;motor sus;motor ariza"),
 ("RUDDER","YE6uml6M-rQ",73,101,"Rudder (istikamet dümeni) ne yapar?","rudder, istikamet dümeni, sapma, kuyruk, burun sağa sola","rudder;istikamet dumen"),
 ("ELEVATOR","YE6uml6M-rQ",173,217,"Elevatör (irtifa dümeni) ne yapar?","elevatör, irtifa dümeni, yunuslama, burun yukarı aşağı","elevator;irtifa dumen;yunuslama"),
 ("AILERON","YE6uml6M-rQ",246,295,"Aileron (kanatçık) ne yapar?","aileron, eleron, kanatçık, yatış","aileron;eleron;kanatcik"),
 ("KAYIT_500GR","O6XedUh_pvM",207,234,"500 gram altı drone için de kayıt gerekir mi?","shgm, kayıt, 500 gram altı, uçuş izni","500 gram;500 gr;drone kayit;kayit zorunlu"),
 ("KAYIT_UCRETI","O6XedUh_pvM",339,366,"SHGM drone kayıt ücreti ne kadar? (2026)","kayıt ücreti, 125 lira, ödeme, hizmet kodu","kayit ucret;kayit kac lira;kayit para"),
 ("LISANS","y9ZfPGg7ews",107,164,"Pilot lisansı türleri: P0, P1, P2","lisans, ehliyet, pilot sertifikası, ticari, yaş sınırı, gece uçuşu","gece uc;drone ehliyet;iha ehliyet;drone lisans;iha lisans;pilot lisans;pilot sertifika"),
 ("UCUS_BOLGELERI","y9ZfPGg7ews",164,197,"Nerede uçabilirim? Renkli uçuş bölgeleri","yasak bölge, yeşil turuncu kırmızı bölge, izin, havaalanı","havaalan;havaliman;ucus izni;yasak bolge;nerede uc;nerde uc;kirmizi bolge;yesil bolge"),
 ("IRTIFA_SINIRI","y9ZfPGg7ews",197,223,"En fazla ne kadar yükseğe ve uzağa uçabilirim?","120 metre, irtifa sınırı, yükseklik, mesafe, görüş hattı","120 metre;kac metre yuksek;irtifa sinir;ne kadar yukse"),
 ("CEZALAR","y9ZfPGg7ews",405,433,"Kurallara uymazsam ne ceza alırım?","ceza, lisans iptali, askıya alma, ihlal","drone ceza;iha ceza"),
 ("GIZLILIK","y9ZfPGg7ews",433,453,"Drone ile başkasını veya evini çekmek suç mu?","gizlilik, özel mülk, komşu, izinsiz çekim, kişisel veri","izinsiz cek;drone komsu"),
 ("PUSULA_KALIBRASYON","UqypuzyEYo8",9,59,"Pusula kalibrasyonu nasıl yapılır?","pusula, compass error, kalibrasyon, 360 derece döndürme","pusula;compass"),
 ("IMU_KALIBRASYON","UqypuzyEYo8",71,130,"IMU kalibrasyonu nasıl yapılır?","imu, sensör, ivmeölçer, jiroskop, kalibrasyon","imu"),
 ("GIMBAL_KALIBRASYON","UqypuzyEYo8",169,215,"Gimbal kalibrasyonu nasıl yapılır?","gimbal, kamera eğri, ufuk yamuk, görüntü eğik","gimbal;kamera egri;kamera yamuk"),
 ("ELRS","bqKYmz-s9L0",171,200,"ELRS kumanda protokolü nedir?","elrs, expresslrs, açık kaynak, alıcı","elrs;expresslrs"),
 ("CROSSFIRE","bqKYmz-s9L0",338,384,"Crossfire ne zaman tercih edilir?","crossfire, tbs, uzun menzil, sinyal güveni","crossfire"),
 ("KV_DEGERI","f8En2PA9CPM",90,131,"Motorun KV değeri nedir?","kv, rpm, devir, fırçasız motor","kv nedir;kv deger;rpm"),
 ("KV_SECIMI","f8En2PA9CPM",131,191,"Düşük KV mi, yüksek KV mi?","düşük kv, yüksek kv, motor seçimi, itme gücü, hızlı uçak","dusuk kv;yuksek kv;motor sec"),
 ("PERVANE_SECIMI","f8En2PA9CPM",223,257,"Büyük pervane mi, küçük pervane mi?","pervane boyu, pervane seçimi, itki","buyuk pervane;kucuk pervane;pervane sec;pervane boy"),
 ("ESC_SECIMI","f8En2PA9CPM",286,338,"Kaç amperlik ESC almalıyım?","esc, elektronik hız kontrolcüsü, amper, akım","esc"),
 ("PIL_S_DEGERI","f8En2PA9CPM",368,398,"Pildeki S ne demek? (2S, 3S, 4S)","lipo, hücre sayısı, voltaj, 3s, 4s","s degeri;hucre;2s;3s;4s;6s"),
 ("PIL_C_DEGERI","f8En2PA9CPM",398,457,"Pildeki C değeri ne demek?","lipo, c değeri, anlık akım, deşarj, mah, pil şişmesi","c degeri;30c;pil sis;lipo sis;batarya sis"),
 ("LIPO_SARJ","91MhgdJt5vs",687,737,"LiPo pil kaç amperde şarj edilir?","lipo şarj, amper, 4.2 volt, mah, şarj aleti","lipo sarj;pil sarj;batarya sarj;sarj amper"),
 ("FPV_NEDIR","FHuQ1O4s_vA",32,73,"FPV drone nedir, normal drone'dan farkı ne?","fpv, acro, manuel mod, gözlük, kameralı drone farkı","fpv nedir;fpv fark;acro;akro"),
 ("DRONE_PARCALARI","FHuQ1O4s_vA",90,149,"Drone'un içinde hangi parçalar var?","parçalar, gövde, motor, uçuş kontrolcüsü, esc, alıcı","drone parca;dronun parca;ucus kontrol"),
 ("GORUNTU_SISTEMI","FHuQ1O4s_vA",158,201,"Analog mu dijital mi? FPV görüntü sistemi","analog, dji o4, walksnail, hdzero, gözlük, video verici","analog;goruntu sistem;walksnail;hdzero"),
 ("KUMANDA_SECIMI","FHuQ1O4s_vA",201,257,"İlk kumandayı nasıl seçerim?","kumanda seçimi, radiomaster, edgetx, hall sensör, mod 2","kumanda sec;kumanda al;hangi kumanda;radiomaster"),
 ("SIMULATOR","FHuQ1O4s_vA",258,309,"Önce simülatörde mi çalışmalıyım?","simülatör, liftoff, velocidrone, pratik, başlangıç","simulator;liftoff;velocidrone"),
 ("HAZIR_MI_TOPLAMA_MI","FHuQ1O4s_vA",309,365,"Hazır drone mu almalı, kendim mi toplamalı?","bnf, hazır drone, toplama, lehim, tamir","hazir drone;kendim topla;toplama drone;bnf"),
 ("ILK_UCUS","FHuQ1O4s_vA",433,456,"İlk uçuştan önce üç altın kural","ilk uçuş, güvenlik, pervane sök, açık alan, lipo çantası","ilk ucus;ilk kez uc"),
 ("PID_AYARI","FBiEllbRIVk",212,261,"Drone titriyor: PID ayarı nasıl yapılır?","pid, titreme, sarsıntı, ayar, betaflight, inav","pid;titriyor;titreme;sarsinti"),
]

# Remotion ile ürettiğimiz klipler: YouTube parçası yerine bunlar oynar (dosya, süre sn)
BIZIM = {"STALL": ("klipler/stall.mp4", 25)}

def altyazi(v):
    p = ALTYAZI / f"{v}.json"
    if not p.exists():
        from youtube_transcript_api import YouTubeTranscriptApi
        ALTYAZI.mkdir(exist_ok=True)
        t = YouTubeTranscriptApi().fetch(v, languages=["tr"])
        p.write_text(json.dumps([(round(s.start, 1), round(s.duration, 1), s.text) for s in t], ensure_ascii=False), encoding="utf-8")
    return json.loads(p.read_text(encoding="utf-8"))

def metin(v, bas, bit):
    t = " ".join(m for s, _, m in altyazi(v) if bas - 1 <= s < bit)
    t = re.sub(r"\[(müzik|homurdanır)\]|>>", " ", t, flags=re.I)
    return re.sub(r"\s+", " ", t).strip()

klipler = []
for cid, v, bas, bit, baslik, etiket, anahtar in K:
    kanal, sure = VIDEO[v]
    assert 10 <= bit - bas <= 60, (cid, bit - bas)
    klipler.append({
        "clip_id": cid, "title": baslik, "source_url": f"https://www.youtube.com/watch?v={v}",
        "video_id": v, "channel": kanal, "start_s": bas, "end_s": bit, "video_s": sure,
        "transcript": metin(v, bas, bit), "tags": etiket.split(", "), "keywords": [a for a in anahtar.split(";") if a],
    })
    if cid in BIZIM:
        klipler[-1]["file"], klipler[-1]["file_s"] = BIZIM[cid]
klipler.append({
    "clip_id": "IHA_PARCALARI", "title": "İHA'nın içinde hangi parçalar var? (parça parça söküm)",
    "source_url": "https://github.com/19ceng/repli-qa-v2/pull/43", "video_id": "", "channel": "Kendi animasyonumuz",
    "start_s": 0, "end_s": 59, "video_s": 59,
    "transcript": "Kamera gimbali: İHA'nın gözü. Antenler: yerle konuşur. Üst kapak: elektroniği korur. Uçuş kontrol kartı: İHA'nın beyni. "
                  "LiPo batarya: bütün sistemi besler. ESC: motorun hızını ayarlar. Motor ve itici pervane: İHA'yı ileri götürür. "
                  "Kanatlar: kaldırma kuvvetini üretir. Kanatçık servosu: İHA'yı sağa sola yatırır. V kuyruk: yukarı aşağı ve sağa sola yönlendirir. "
                  "Gövde: bütün parçaları bir arada tutar.",
    "tags": ["sabit kanatlı iha", "söküm", "bileşenler", "iç yapı"],
    "keywords": ["iha parca", "iha icinde", "ucak parca", "ucagin parca", "ifixit", "iha sok"],
    "file": "klipler/iha-parcalari.mp4", "file_s": 59,
})
(KOK.parent / "catalog.json").write_text(
    json.dumps({"fallback_id": "FALLBACK_01", "clips": klipler}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
print(len(klipler), "klip yazıldı")
