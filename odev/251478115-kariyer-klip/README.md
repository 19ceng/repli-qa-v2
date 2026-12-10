# Kariyer Klip Seçici — "Üretme, Seç!"

CV, staj ya da mülakat sorunu yazarsın. Sistem cevap **yazmaz**: Türkçe kariyer videolarından önceden ayıklanmış 20 parçadan sorunla eşleşen **tek bir parçayı** seçer ve YouTube gömme oynatıcısında **tam o aralıkta** (`start`–`end`) oynatır.

- **Canlı uygulama:** https://repli-qa-v2-six.vercel.app/
- **Demo videosu (60–90 sn):** https://youtu.be/ymvYe41vz2w
- **Sözleşme ve eşikler:** [`SPEC.md`](SPEC.md) · **Katalog:** [`catalog.json`](catalog.json) · **Eval:** [`eval_report.md`](eval_report.md)

## Kurulum (3 komut)
```bash
npm install
cp .env.example .env        # TYPESAFE_API_KEY'i doldur (boş bırakılırsa yalnızca anahtar kelime + fallback çalışır)
npm run dev                 # http://localhost:3000
```
Testler: `npm test` · Eval: `npm run eval` · Regresyon kancası: `npm run hooks` (bir kez)

## Nasıl çalışır
1. **Deterministik ön katman (LLM'e gitmez, ~1 ms):** boş girdi, 300 karakterden uzun girdi, saldırı / prompt injection kalıbı ve açık alan dışı kelimeler → yedek klip; güçlü etiket eşleşmesi → `keyword` katmanı.
2. **JEV System One seçici:** İsteme yalnızca soru ve katalogdaki `clip_id + title + tags` listesi gider; seçenekler `choice` sorusuyla **enum** olarak verilir. Dönen kimlik katalogda değilse, güven < 0,45 ise, API hatası ya da 2,2 sn zaman aşımı olursa → `FALLBACK`.
3. **Cevap nesnesi** yalnızca `clip_id, confidence, reason, fallback, layer, latency_ms` taşır (`api/decide.ts`). Arayüz klibi `catalog.json`'dan bulur; metin, ses, video ya da avatar üretilmez.
4. **Arayüz:** soru gönderilince bekleme döngüsü (animasyon + isteğe bağlı döngü sesi) oynar; ardından seçilen parça `start_s`'den başlayıp `end_s`'de durur. Altında kaynak linki, "Neden bu klip?", karar katmanı, gecikme (ms), güven ve aralık görünür.

## Katalog nasıl damıtıldı
Kaynaklar dört herkese açık Türkçe YouTube videosu (Assessment Systems, Deniz Akademi/Henza Yetiş, De Kimmiş ?, Tunahan T Kösekahya). Aralıklar, bu videoların zaman damgalı otomatik transkript notlarından (readray.ai / lilys.ai video notları) çıkarıldı: her bölümün başladığı ve konunun değiştiği saniyeler bulundu, 10–60 sn'lik tek konulu aralıklar seçildi (en kısa 18 sn, en uzun 59 sn). `transcript` alanı şu an aralıkta söylenenlerin **özeti**dir (`"transcript_kind": "ozet"`). Elle kontrol: her klip YouTube'da açılıp aralık izlenince `"verified": true` yapılır ve transkript YouTube'un "Transkripti göster" panelinden birebir kopyalanır. **Elle kontrol edilen klip sayısı: 10 / 21** (10 Aralık 2026, canlı sitede izlendi: `MLK_KENDINI_TANIT_01`, `MLK_KARIYER_HEDEF_06`, `MLK_GUCLU_ZAYIF_08`, `MLK_SIRKET_ARASTIRMA_09`, `CV_ATS_11`, `CV_LINKEDIN_13`, `CV_DENEYIMSIZ_18`, `CV_FOTOGRAF_19`, `CV_WORD_PDF_20`, `FALLBACK`; hepsinde başlangıç saniyesi ve konu doğruydu). Kalan 11 klip henüz izlenmedi; transkriptler hâlâ özet. Videolar indirilmez, yeniden yüklenmez; her klibin orijinal linki `source_url` alanındadır.

## Regresyon: her commit öncesi yeşil takım
`npm run hooks` bir `commit-msg` kancası kurar (`.githooks/commit-msg` → `scripts/commit-check.mjs`). Her commit'ten önce **tüm** test takımı koşar; tek bir test bile kırmızıysa commit reddedilir. Tek istisna TDD'nin kırmızı adımıdır: mesajı `test(kırmızı)` ile başlayan commit'te yalnızca **o commit'te yeni eklenen** test dosyası kırmızı olabilir; eski testlerden biri kırmızıysa yine reddedilir. `git log` içinde her davranış için önce `test(kırmızı): …`, sonra `feat: … (TDD-n yeşil)` commit'i görünür:

| Davranış | Kırmızı test | Kod |
|---|---|---|
| TDD-1 katalog dışı `clip_id` / API hatası → fallback | `tests/tdd1_invalid_clip.test.ts` | `src/core/decide.ts`, `src/core/jev.ts` |
| TDD-2 boş / uzun / saldırı girdisi LLM'e gitmeden fallback | `tests/tdd2_prefilter.test.ts` | `src/core/prefilter.ts` |
| TDD-3 üretim yasağı: cevapta yalnızca sözleşme alanları | `tests/tdd3_no_generation.test.ts` | `api/decide.ts` |

## Yayın (Vercel, ücretsiz)
1. vercel.com → GitHub ile giriş → **Add New → Project** → fork'unu seç.
2. **Root Directory:** `odev/251478115-kariyer-klip` · Framework: Other (build `npm run build`, çıktı `dist` — `vercel.json`'da tanımlı).
3. **Environment Variables:** `TYPESAFE_API_KEY` = JEV anahtarın. Anahtar yalnızca sunucu fonksiyonunda (`api/decide.ts`) okunur, istemciye gömülmez.
4. Deploy. Linki gizli pencerede, giriş yapmadan aç.

## Maliyet
Anahtar kelime ve ön katman: **$0** (LLM çağrısı yok). JEV katmanı: sorgu başına en fazla 1 çağrı; JEV yanıtı token sayısı döndürmediği için istem boyutu raporda karakter/4 ile **tahmin** edilir. JEV belgelerinde fiyat yazmadığından çağrı başı fiyat `JEV_PRICE_PER_CALL_USD` ile girilir ve `eval_report.md` maliyeti `çağrı sayısı × fiyat` olarak hesaplar.

## Bilinen sınırlar
- Transkriptler şimdilik özet; birebir metin elle doğrulamayla eklenecek.
- Bazı YouTube videoları gömmeye kapalı olabilir; o durumda oynatıcı hata gösterir, kaynak linki yine çalışır.
- Anahtar kelime katmanı yazım hatalarında ("linkdin") kaçırabiliyor; bu soruları JEV yakalamalı (bkz. `eval_report.md`).

## AI Ajan Beyanı
- **Kullanılan ajan:** Claude (Claude Code tabanlı; Opus 5.5). SPEC taslağı, katalog adaylarının bulunması, karar motoru, testler, eval koşucusu ve arayüz ajanla yazıldı; aralıkların ve transkriptlerin doğrulanması ve canlı JEV ölçümü benim.
- **"Bitti" dendiği ama bitmediği an 1:** Geçen haftaki projede ajan özelliğin eklendiğini söyledi, ama `npm start` çıktısında beklenen "Kişisel not: açık" satırı yoktu. Eski klasördeki kodu çalıştırdığımı `Test-Path server\llm.ts` (False) ile fark ettim.
- **An 2:** Ajan "testler geçti" dediğinde JEV hiç canlı ölçülmemişti (taklit sunucuyla geçiyordu). Bunu `npm run eval` çıktısında JEV satırının "ÖLÇÜLMEDİ" yazmasından görürsün; canlı ölçüm yalnızca anahtarla `npm run eval` çalıştırınca rapora girer. _(canlı ölçümü yaptıktan sonra sonucu buraya yaz)_
- **An 3 (bu hafta):** İlk eval'de anahtar kelime katmanı %71,9 çıktı; etiketler Türkçe ekli kelimeleri ("mülakatta") kaçırıyordu. Düzeltme genel kural olarak yapıldı; altın setteki beklentiler değiştirilmedi (`git log -- tests/golden_eval.json`).
- **Test dosyası değişiklikleri:** Testler TDD sırasıyla eklendi; mevcut bir testi gevşeten değişiklik yok. PR açıklamasında her test dosyası listelenir.
- **Öğrenci notu:** _(kendi gözlemin)_
