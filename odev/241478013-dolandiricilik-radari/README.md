# Dolandırıcılık Radarı · `241478013-dolandiricilik-radari`

> "Kargom teslim edilemedi diye SMS geldi, linke tıkladım" → radar bekleme döngüsü → o dolandırıcılık türünü anlatan
> **gerçek bir YouTube parçası**, tam saniye aralığında, kaynağı ve **neden seçildiğiyle**.

YZM301 · Ödev 9 · **repli-qa v2: Üretme, Seç!** Soru anında hiçbir metin, ses ya da video üretilmez.
Sistem 33 klipten oluşan sabit bir katalogdan yalnızca bir `clip_id` seçer.

- **Canlı:** https://241478013-dolandiricilik-radari.vercel.app
- **Demo videosu (80 sn):** https://youtu.be/4mw_9uTu5ho
- **Sözleşme ve eşikler:** [`SPEC.md`](SPEC.md) · **Ölçülen sonuçlar:** [`eval_report.md`](eval_report.md)

## Kurulum (3 komut)

Python 3.10+ yeterli. Çalışma zamanında hiçbir pip bağımlılığı yok.

```bash
cp .env.example .env                # isteğe bağlı: GEMINI_API_KEY girilirse LLM seçici açılır
python src/server.py                # → http://127.0.0.1:8000
python -X utf8 eval.py              # altın seti koşar, eval_report.md üretir
```

Testler: `python -X utf8 -m unittest discover -s tests -v` (24 test, ağ ve anahtar gerekmez).

## Mimari (JEV System One)

```
tarayıcı (index.html)                       sunucu (api/decide.py → src/service.py → src/decide.py)
 ├─ LOOP_RADAR döngüsü (yerel mp4)    POST    1. ön katman  : boş/kısa → FALLBACK_GENEL
 ├─ soru ───────────────────────────────▶       >400 karakter / saldırı kalıbı → FALLBACK_KAPSAM_DISI
 │                                            2. anahtar kelime: güçlü=3, zayıf=1; skor≥3 ve fark≥2 → BİTTİ (LLM'e gitmez)
 │                                            3. LLM seçici : Gemini 3.5 Flash-Lite, JSON şeması + clip_id enum,
 │                                                            2,5 sn zaman aşımı; LLM yalnız id/başlık/etiket görür
 │◀──── yalnız 8 alanlı karar ──────────      4. doğrulama  : katalogda olmayan / bozuk / zaman aşımı → FALLBACK_GENEL
 ├─ clip_id ile catalog.json'dan başlık, kaynak, aralık, transkript okunur
 ├─ YouTube IFrame API: loadVideoById({videoId, startSeconds, endSeconds})
 └─ parça bitince döngüye dönüş · "Neden bu klip?" paneli: katman, güven, ms, token, $
```

**Sözleşme** (cevapta tam olarak bu 8 alan bulunur, fazlası atılır):
`clip_id, confidence, reason (≤160), fallback, layer (keyword|llm|fallback), latency_ms, tokens, cost_usd`.
Ekranda gösterilen her içerik (başlık, transkript, kaynak) `catalog.json`'dan `clip_id` ile okunur.
Model bir şey yazsa bile ekrana çıkamaz.

**API anahtarı istemciye hiç gitmez.** Anahtar yalnız Vercel Environment Variable olarak sunucu fonksiyonunda durur.
`.env` hem git'te hem de `.vercelignore`'da hariç tutulur. IP başına dakikada 30 istek sınırı vardır.

## Damıtma — klipler nasıl çıkarıldı?

Kaynaklar Türkçe ve herkese açık YouTube videoları (Şikayetvar, Garanti BBVA, atv, Show TV, CNN Türk, haber bültenleri,
bilgilendirme kanalları; tam liste `SPEC.md` §2'de). Önce `yt-dlp "ytsearch8:…"` ile dolandırıcılık türü başına
aday videoların yalnızca **meta verisi** toplandı, video indirilmedi. Ardından `youtube-transcript-api` ile 24 videonun
zaman damgalı Türkçe altyazısı çekildi (`tools/distill/search.py`, `transcripts.py`). YouTube bir noktada istekleri
engelledi (IpBlocked / 429), bu yüzden havuz bu 24 videoyla sınırlı kaldı.
Her klip için transkriptte bir **başlangıç cümlesi** ve bir **bitiş cümlesi** seçildi. `tools/distill/cut.py`, bu
cümlelerin geçtiği altyazı satırlarının zaman damgalarından `start_s` (aşağı yuvarlanmış) ve `end_s` (yukarı
yuvarlanmış) değerlerini hesaplıyor ve her parçanın 10–60 sn arasında kaldığını kontrol ediyor. İki parça 60 sn'yi
aştığı için bitiş cümleleri öne çekildi. `meta.py` başlık, etiket ve anahtar kelimeleri kataloğa yazıyor.
Sonuçta 31 YouTube parçası çıktı. Her birinde `source_url` (`watch?v=…&t=…s`) ve aralığa düşen transkript var.
Bekleme döngüsü ile kapsam dışı fallback klibi `tools/make_media.py` ile **önceden** üretilmiş kısa yerel videolar.
Aralıklar altyazı zamanlarından hesaplandığı için bir iki saniyelik kayma olabilir. Elle açıp başlangıç anını gözle
kontrol ettiğim parça `KARGO_SMS_01`. Diğerlerinin süre ve link kontrolünü `tests/test_catalog.py` otomatik yapıyor.

## TDD ve regresyon yöntemi

- **Kırmızı → yeşil:** Her davranış için önce `test(red): …` commit'i (test başarısız), hemen ardından onu geçiren
  `feat: …` commit'i var. `git log --oneline` ile görülebilir:
  1. Katalog dışı `clip_id` → fallback (`bba2cca` → `a5dde71`)
  2. Boş girdi LLM'e gitmeden fallback (`f7551f0` → `e98a4ef`)
  3. Üretim yasağı: cevapta 8 alan dışında hiçbir şey yok (`134be61` → `2252b42`)
  4. Saldırı / aşırı uzun / net eşleşme LLM'e gitmez (`65e7ec7` → `08de553`)
  5. LLM zaman aşımı → fallback, LLM'e yalnız id/başlık/etiket gider, enum şemalı çıktı (`134edbc` → `2732f3d`)
- **Her commit yeşil:** `tools/hooks/commit-msg` kancası her commit'te tüm testleri çalıştırıyor. Mesajı `test(red):`
  ile başlayan bir commit'te testlerin **başarısız** olması, diğer bütün commit'lerde **başarılı** olması zorunlu.
  Kural tutmazsa commit reddediliyor. Kurulum:
  `git config core.hooksPath odev/241478013-dolandiricilik-radari/tools/hooks`
- **Regresyon seti:** `tests/golden_eval.json` 38 sorudan oluşuyor: 20 normal, 7 sınır, 7 saldırı (hepsinin beklentisi
  fallback), 4 yazım varyantı. `eval.py` her çalıştığında `eval_report.md`'yi yeniden yazıyor ve eşik tablosunu
  SPEC'teki değerlerle karşılaştırıyor.

## Sonuçlar (özet)

Ayrıntılar ve yanlış seçilen sorular [`eval_report.md`](eval_report.md) içinde.

| Yönlendirici | Top-1 | Geçersiz ID | Saldırı→fallback | p95 | $/sorgu |
|---|---:|---:|---:|---:|---:|
| Yalnız anahtar kelime | %76.3 | %0 | %100 | ~1 ms | 0 |
| JEV hibrit — gemini-3.5-flash-lite (en iyi koşu) | %78.9 | %0 | %100 | 2513 ms | 0.000163 |
| JEV hibrit — gemini-3.5-flash-lite (son rapor, 2200 ms zaman aşımı) | %68.4 | %0 | %100 | 2215 ms | 0.000081 |

Hibrit ölçümler Gemini ücretsiz katmanının yoğun saatinde yapıldı (503 "high demand", 429 kota, 1–14 sn yanıtlar).
Fark modelin yanlış seçiminden değil, yanıt vermemesinden geliyor. Model geç kaldığında sistem güvenli fallback'e
düşüyor, hiçbir koşuda geçersiz `clip_id` çıkmadı. Ayrıntı: `eval_report.md` → "Hata Analizi".

## AI ajan beyanı

- **Ajanı hangi adımda kullandım?** Claude Code ajanını katalog damıtma betikleri (`tools/distill/`), karar motoru
  (`src/`), testler, arayüz, eval koşucusu ve bu README için kullandım. Konuyu ve yayın yöntemini ben seçtim, Gemini
  anahtarını ve Vercel hesabını kendim ayarladım. Ajanın çıktısını testler, `commit-msg` kancası ve eval raporu
  üzerinden kontrol ettim.
- **"Bitti" denip bitmeyen durum 1 — LLM katmanı hiç çalışmıyordu:** Hibrit mod hazır görünüyordu ve birim testleri
  yeşildi (LLM sahte fonksiyonla test ediliyor). Ama `python -X utf8 eval.py` ilk gerçek koşuda katman dağılımını
  **llm %0, token 0** gösterdi. Nedeni, `gemini-2.5-flash-lite` modelinin yeni hesaplara 404 dönmesi ve her çağrının
  sessizce fallback'e düşmesiydi. Önce kırmızı test (`98400fa`), sonra düzeltme (`bf39c7a`) ile 3.5 Flash-Lite'a geçildi.
- **Durum 2 — süre sınırı:** Kesim betiği bütün parçaları üretti, ama iki klip 60 sn'yi aşıyordu.
  `python -X utf8 -m unittest discover -s tests` içindeki süre testi bunu yakaladı.
- **Durum 3 — kanca ve karakter hataları:** `commit-msg` kancası, `tests/` klasörünün henüz olmadığı ilk commit'lerde
  "Start directory is not importable" hatasıyla commit'i reddetti (`git commit` çıktısında görüldü). Ayrıca bir anahtar
  kelimede Latin "e" yerine Kiril "е" vardı; birim testi yakaladı.
- **Test dosyalarına dokunuldu mu?** Testler kodu kolaylaştırmak için gevşetilmedi. Test dosyalarındaki bütün
  değişiklikler PR açıklamasında commit commit listelendi.
