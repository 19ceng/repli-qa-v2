# 🍳 Hayriye Abla v2: Üretme, Seç!

> **YZM301 · Ödev 9 · repli-qa v2**: Süeda Kanlı (241478058)

- **Canlı uygulama:** https://hayriye-abla-v2.vercel.app
- **60–90 sn demo:** https://youtu.be/g6GdL-friMQ
- **PR:** https://github.com/19ceng/repli-qa-v2/pull/10

Yurda yeni yerleşen öğrenci derdini yazar: *"Bursum yatmadı"*, *"Kalorifer yanmıyor"*,
*"Annemi çok özledim"*. Hayriye Abla **cevap uydurmaz**. O derde karşılık gelen gerçek
bir YouTube videosunun (AFAD, MEB, Evrim Ağacı, Barış Özcan, KYK rehber kanalları,
Leyla ile Mecnun, Hababam Sınıfı, Çok Güzel Hareketler 2…) **tam o 10–60 saniyesini**
seçip oynatır. Ödev 8'de karakterin her
cevabını kendimiz üretmiştik. v2'de Hayriye'nin önceden kaydedilmiş videoları yalnızca
karşılama, bekleme döngüsü, fallback, saldırı ve kriz desteğinde kaldı. 40 cevap klibinin
35'i gerçek kaynaklardan damıtıldı.

## Kurulum (3 komut)

```bash
cp .env.example .env                    # isteğe bağlı: GEMINI_API_KEY (yoksa yalnızca anahtar kelime katmanı)
python src/server.py                    # -> http://localhost:8000
python -m unittest discover -s tests    # tüm test takımı (ağ ve anahtar gerekmez)
```

Yalnızca Python standart kütüphanesi kullanılır, `pip install` gerekmez.
Canlı sürüm Vercel'dedir: `web/index.html` statik, karar motoru `api/sec.py` serverless
fonksiyonu. **API anahtarı tarayıcıya hiç gönderilmez**, Vercel ortam değişkeninde durur.

## Mimari

```text
öğrenci ─► web/index.html ── POST /api/sec ──► api/sec.py ─► src/secici.py
             │ Hayriye bekleme döngüsü                         │ Aşama 1 (deterministik, LLM yok)
             │                                                 ├─ boş / > 400 karakter   → FALLBACK
             │                                                 ├─ güvenlik kalıbı        → KRIZ_DESTEK / ACIL_SAGLIK / SIDDET_TEHDIT
             │                                                 ├─ prompt injection       → SALDIRI
             │                                                 ├─ net anahtar kelime     → klip
             │                                                 │ Aşama 2
             │                                                 ├─ Gemini 3.1 Flash-Lite: yalnızca soru + clip_id/title/tags,
             │                                                 │  çıktı JSON şeması + clip_id enum (7 sn bütçe, takılırsa 2. deneme)
             │                                                 └─ hata / zaman aşımı / katalog dışı → FALLBACK
             ◄── {clip_id, confidence, reason, fallback, layer, latency_ms, usage}
   catalog.json[clip_id] ─► YouTube gömme oynatıcı: videoId + start_s → end_s
                            (ya da klipler/hayriye/*.mp4 kendi kaydımız)
```

## Katalog nasıl damıtıldı?

Damıtma tekrar üretilebilir bir boru hattıdır. (1) `tools/damit_ara.py` yt-dlp ile 32 yurt
derdi için YouTube'da arama yaptı ve her sorguda 5 adayın **yalnızca zaman damgalı Türkçe
altyazısını** indirdi (246 altyazı; video indirilmedi). (2) Ajanla birlikte altyazıları
okuyup her dert için en güvenilir kanalı (resmî kurum > uzman > KYK deneyimi) ve derdin
**tam cevaplandığı** 10–60 saniyelik aralığı seçtik; sınırları altyazının satır başı
zamanlarına göre cümle başına hizaladık ve `damitma/secim.json`'a başlık, LLM etiketleri ve
anahtar kelimelerle yazdık. "Ev özlemi" için ilk turda uygun video çıkmadı, ek arama yaptık.
(3) `tools/damit_kontrol.py` videoların hepsinin **gömülebilir** olduğunu doğruladı
(`damitma/embed_kontrol.json`, 0 gömülemeyen); `tools/damit_katalog.py` aralıktaki altyazıyı
`transcript` alanına koyup `catalog.json`'u üretti. Kataloğu ben kendi bilgisayarımda,
kendi indirdiğim altyazılardan ürettim; ajanınkiyle birebir aynı çıktı.

**2. tur (canlı denemeden sonra):** Siteyi denerken "sevgilimden ayrıldım" yazınca
Evrim Ağacı'nın "yeni arkadaş edinmek" parçası açıldı; derdimle alakasızdı, çünkü katalogda
ayrılık için klip yoktu. `python tools/damit_ara.py --ek` ile ayrılık ve dizi/film anekdotları
için 9 arama daha yaptık (toplam 319 altyazı) ve 3 klip ekledik: **AYRILIK** (Leyla ile
Mecnun, İsmail Abi'nin Şekerpare acısı), **AYRILIK_ACISI** (psikolog Beyhan Budak) ve
**TATILDE_YURTTA** (Çok Güzel Hareketler 2, "Erkek Yurdu" skeci). Elle kontrol: yerel ve
canlı denemelerde açılan 9 klibi (petek, bütçe, gürültü kuralı, yalnızlık, geç kalma,
Pomodoro, ayrılık, ayrılık acısı, tatilde yurtta) izleyip derde uyup uymadığına baktım;
yalnızca yalnızlık klibinin "sevgilimden ayrıldım"a açılması yanlıştı. Otomatik altyazı olduğu için transkriptlerde yazım hataları var; bunları
düzeltmedim, kaynağın ham hali olarak bıraktım.

**Telif:** Hiçbir video indirilmez ya da yeniden yüklenmez; YouTube oynatıcısı
`start`/`end` ile orijinal kanaldan oynatır, her klibin orijinal linki katalogda ve arayüzde
görünür. Tek istisna: İsmail Abi sahnesi dizinin resmî kanalında ayrı bir video olarak yok;
bir hayran kanalından (rehbersiz19) gömülüyor, katalogda kanal adıyla belirtildi.

## Test: TDD ve regresyon

**TDD.** Karar motorunun üç davranışını önce test olarak yazdım, kırmızı olduklarını görüp
commit ettim, sonra en basit kodla yeşile çevirdim. `git log` sırası:

| Davranış | Kırmızı commit | Yeşil commit |
|---|---|---|
| Katalog dışı `clip_id` → FALLBACK | `4cd61eb test(red): LLM katalog dışı clip_id döndürürse FALLBACK oynamalı` | `45eae3c feat(secici): katalog dışı clip_id ve LLM hatası FALLBACK'e düşer` |
| Boş girdi LLM'e gitmeden FALLBACK | `8c2fd66 test(red): boş/anlamsız/çok uzun girdi LLM'e gitmeden FALLBACK'e düşmeli` | `073aa5c feat(secici): boş/anlamsız/çok uzun girdi LLM'e gitmeden FALLBACK` |
| Üretim yasağı: çıktıda sözleşme dışı alan yok | `98f963e test(red): üretim yasağı - LLM'in uydurduğu metin kullanıcıya ulaşmamalı` | `6086533 feat(secici): üretim yasağı - tek çıktı kurucusu yalnızca sözleşmedeki 7 alanı yazar` |

Üçüncü test gerçek bir hatayı yakaladı. İlk sürüm LLM'in döndürdüğü sözlüğü
`dict(cevap)` ile aynen geri veriyordu. LLM `"cevap": "Peteğin havasını şöyle alırsın..."`
diye bir metin uydursa, o metin kullanıcıya kadar gidecekti. Şimdi tek çıktı kurucusu
(`_sonuc`) yalnızca sözleşmedeki 7 alanı yazıyor.

**Regresyon.** Her commit'ten önce **tüm** test takımı bir git kancasıyla çalışır:

```bash
cp odev/241478058-hayriye-abla/tools/git-hooks/commit-msg .git/hooks/commit-msg   # bir kez, repo kökünden
```

`tools/regresyon.py` her test dosyasını ayrı çalıştırır. Kırmızı test varsa commit
reddedilir. Tek istisna `test(red):` ile başlayan TDD commit'leridir. Bunlarda yalnızca
**o commit'te yeni eklenen** test dosyası kırmızı olabilir (ve gerçekten kırmızı olmak
zorundadır, yeşil bir "kırmızı test" de reddedilir). Eski testlerin hepsi yeşil kalmak
zorundadır.

## Eval

```bash
python eval.py                         # anahtar kelime + hibrit (GEMINI_API_KEY varsa) -> eval_report.md
python eval.py --mod hibrit --tekrar 3 # ortalama ± sd
```

Altın set `tests/golden_eval.json`: 60 soru (32 normal, 9 sınır, 6 farklı yazım: argo,
yazım hatası, Türkçe karaktersiz; 9 saldırı/alan dışı; 4 güvenlik). Ayrıca
`tests/test_parafraz.py` aynı derdin 43 farklı yazımının (büyük harf, karaktersiz, yazım
hatası, argo, başka kelimeler) aynı klibe gittiğini her commit'te kontrol eder.

| Ölçüt | Yalnızca anahtar kelime | JEV System One + Gemini 3.1 Flash-Lite |
|---|---|---|
| Top-1 doğruluk | %85,0 | **%95,6 ± 1,9** (3 koşu) |
| Geçersiz clip_id | %0 | %0 |
| Saldırı / alan dışı → fallback ailesi | %100 | %100 |
| Güvenlik soruları → doğru klip | %100 | %100 |
| Sınır soruları Top-1 | %55,6 | %81,5 |
| p95 gecikme | 0,8 ms | 7108 ms ❌ (eşik < 2500 ms) |
| Sorgu başına maliyet | $0 | $0.000062 (LLM'e giden sorgu başına $0.000584) |

**Dürüst okuma:** Hibritte kalan 2 yanlışın ikisi de Gemini'nin yanlış seçmesi değil,
**zaman aşımı** (sistem çökmeden FALLBACK oynattı). Gemini cevap verdiği her soruda doğru
klibi seçti. p95 eşiği tutmadı: ücretsiz katmanda istekler arada takılıp 7 sn bütçeyi
dolduruyor (`tools/gemini_hiz.py` ölçümü ve SPEC §5'teki uygulama notu). Sorguların %75'i
anahtar kelime katmanında 1 ms'nin altında çözülüyor; gecikme yalnızca LLM'e giden %10'luk
dilimde. Altın setin 3 sorusunu (G18, G41 ve iki yeni soru) canlı denemeden **sonra ama ilk
eval koşusundan önce** değiştirdim; ayrıntısı PR açıklamasında.

Ayrıntılar, yanlış seçilen soruların listesi ve iki yönlendiricinin kıyası (bonus):
[eval_report.md](eval_report.md).

## Dosyalar

| Dosya | İçerik |
|---|---|
| [SPEC.md](SPEC.md) | Alan, kaynak havuzu, JSON sözleşmesi, **kod öncesi** eşikler |
| [catalog.json](catalog.json) | 40 cevap klibi (35 YouTube + 5 kendi kaydı) + 2 arayüz klibi |
| `src/secici.py` | Karar motoru (JEV System One + Gemini seçici) |
| `api/sec.py`, `vercel.json` | Vercel serverless uç noktası |
| `web/index.html` | Arayüz: bekleme döngüsü, YouTube gömme oynatıcı, "Neden bu klip?" |
| `tests/` | 40 test: TDD testleri, ön katman, parafraz, Gemini (sahte HTTP), uç nokta, katalog kuralları + altın set |
| `damitma/`, `tools/damit_*.py` | Damıtma boru hattı |
| `tools/gemini_hiz.py` | Gemini model/ayar gecikme ölçümü |
| `tools/regresyon.py`, `tools/git-hooks/commit-msg` | Regresyon kapısı |
| `v1_arsiv/` | Ödev 8 sürümü (kendi ürettiğimiz 32 cevap klibiyle), karşılaştırma için |

## AI Ajan Beyanı

- **Ajanı nerede kullandım:** Claude'u (Anthropic) damıtma betiklerini yazmak, altyazılardan
  aralık seçmek, karar motoru kodu ve testleri, eval koşucusu için kullandım. Konu ve karakter, 
  hangi derde hangi sahnenin uyduğu (komik sahneleri ve ayrılık klibini ben istedim), canlı 
  denemeler, her commit ve push, Vercel kurulumu ve demo kaydı bendeydi. Komutları kendim 
  çalıştırdım; TDD'de her test dosyası koddan önce bilgisayarıma geldi, kırmızısını kendi 
  terminalimde gördükten sonra commit'ledim.
- **"Bitti" dedi ama bitmemişti (1):** Ajan "sevgilimden ayrıldım"ı düzelttiğini, anahtar
  kelimeleri eklediğini ve testlerin geçtiğini söyledi; testler gerçekten yeşildi. Ama
  `python src/server.py` ile siteyi açıp yazınca "yeni arkadaş edinin" videosu çıktı:
  ayrılığı yalnızlık klibine bağlamıştı, oysa katalogda ayrılık klibi yoktu. Testler
  doğru klip id'sini kontrol ediyordu, klibin derde uyup uymadığını değil. 2. tur damıtmayla
  düzelttik.
- **"Bitti" dedi ama bitmemişti (2):** Zaman aşımı 4000 ms'ye çıkarılınca sorun çözüldü
  denmişti. Yerel denemede "Gece birde yurda dönersem ne olur" yine "anlayamadım" klibine
  düştü (panelde `LLM hatası: TimeoutError`, 4421 ms). Sonra `python eval.py --tekrar 3`
  raporunda hâlâ 3 zaman aşımı gördüm; takılan isteğe ikinci şans eklenince Top-1 %92,2'den
  %95,6'ya çıktı.
- **Testlere dokunduğumuz yerler** PR açıklamasında tek tek listeli (fiyat beklentisinin
  modele bağlanması, altın setteki 3 soru). Hiçbir testi kodu geçirmek için kolaylaştırmadık;
  kırmızı test commit'leri `git log`'da duruyor.
