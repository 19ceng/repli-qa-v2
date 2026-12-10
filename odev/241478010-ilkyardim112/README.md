# ilkyardim112 — İlk Yardım Radarı (repli-qa v2: "Üretme, Seç!")

Kullanıcı acil durumu kendi cümlesiyle yazar ("arkadaşımın boğazına lokma kaçtı, öksüremiyor"). Sistem bir cevap **üretmez**.
Türk Kızılay ağırlıklı resmi eğitim videolarından önceden damıtılmış **28 klip + 1 fallback** içeren kataloğun içinden tam o anı
gösteren **10–60 saniyelik** parçayı **seçer**. Seçilen parça YouTube gömülü oynatıcıda `start`/`end` ile oynatılır.

- **Canlı uygulama:** https://ilkyardim112.vercel.app
- **Sözleşme ve eşikler:** [SPEC.md](SPEC.md) (koddan önce commit edildi)
- **Katalog:** [catalog.json](catalog.json) · **Değerlendirme:** [eval_report.md](eval_report.md)

## Kurulum (3 komut)

```bash
cd odev/241478010-ilkyardim112 && cp .env.example .env   # GEMINI_API_KEY'i doldur (anahtar yoksa sistem yalnız anahtar kelime + fallback ile çalışır)
npm test                                                  # 15 birim/sözleşme testi
npm run dev                                               # http://localhost:3112  ·  npm run eval → eval_report.md
```

Node 20+ yeterli; npm bağımlılığı yok. Vercel'de proje kökü bu klasördür. Ortam değişkeni `GEMINI_API_KEY` yalnızca
`api/route.js` serverless fonksiyonunda okunur ve istemciye hiçbir zaman gönderilmez.

## Mimari — JEV System One

```
soru ──► [1] Deterministik ön katman ──► [2] Gemini enum seçici ──► [3] Güvenli fallback
          boş/uzun(>300) → fallback        clip_id ∈ katalog enum'u    API hatası, timeout,
          injection / alan dışı → fallback  (responseSchema)            enum dışı id, güven < 0.5
          net anahtar kelime → klip (≤1 ms)  thinking: minimal          → FALLBACK_112 ("112'yi ara")
```

- **Üretim yasağı kodda zorlanır.** Cevap nesnesinde yalnızca `clip_id, confidence, reason, fallback, layer, latency_ms, tokens, cost_usd` alanları bulunur (TDD-3 bunu test eder). Oynatılan URL, aralık ve transkript istemcide `catalog.json`'dan **id ile** bulunur. LLM `answer`, `transcript` gibi alanlar uydursa bile bunlar cevaba sızmaz.
- **Belirsizlik LLM'e gider.** Anahtar kelime katmanında ikinci en iyi skor birincinin %80'ine yakınsa (ör. "bebeğim … nefes alamıyor" hem Heimlich hem bebek klibini tetikler) karar Gemini'ye bırakılır.
- **Kuyruk gecikmesi:** Gemini 1,2 sn içinde dönmezse aynı isteğin ikinci kopyası atılır ve ilk dönen kullanılır. Toplam bütçe 2,3 sn'dir; bütçe aşılırsa fallback döner.
- **Bekleme döngüsü:** CSS nabız ve EKG animasyonu ile `catalog.json → wait_loop` içindeki sabit satırlardan oluşur. Hiçbir şey üretilmez.

## Damıtma

Kaynak havuzu Türk Kızılay'ın resmi kanalı (klip başına 15–120 sn'lik konu videoları), Türk Kızılay Akademi, "Sağlık"
kanalı ve T.C. Çalışma ve Sosyal Güvenlik Bakanlığı. Videolar YouTube aramasıyla bulundu. Her videonun **"Transkripti göster"** paneli,
video **oynatılmadan** (sessize alınıp duraklatılarak) okundu ve zaman damgalı metinden ilgili adımı anlatan 10–60 sn'lik aralık
seçildi. Otomatik Türkçe altyazıdaki ASR hataları elle düzeltildi ("be kez" → "beş kez", "lik manevrası" → "Heimlich manevrası").
Bozuk transkriptli ya da transkriptsiz videolar elendi (burkulma, sara, uzun turnike videosu). Bütün videoların gömmeye izin
verdiği ve `end_s ≤ video süresi` olduğu `ytInitialPlayerResponse` üzerinden kontrol edildi. **29 kaydın tamamının aralığı
transkriptle elle eşleştirildi.** Bir videodan birden fazla klip çıkarıldı. Örneğin Kızılay'ın yetişkin TYD videosu iki
parçaya ayrıldı: 0:03–0:57 bilinç kontrolü ve hava yolu, 0:57–1:40 göğüs basısı. Klip başına `keywords` listesi transkriptin
terimlerinden ve günlük dildeki karşılıklarından ("lokma kaçtı", "kaynar su") elle yazıldı.

## Regresyon yöntemi

- `.githooks/pre-commit` her commit öncesinde `node --test tests/` çalıştırır ve takım kırmızıysa commit'i durdurur. Kurmak için repo kökünde: `git config core.hooksPath odev/241478010-ilkyardim112/.githooks`
- TDD: Üç davranış için önce **kırmızı test** commit'i, ardından **kod** commit'i yapıldı (`git log --oneline`: 338c7a9→867c71e, 34520cb→dd866ef, 9c882b7→62a6c68). Kırmızı commit'teki test `{ todo }` ile işaretlendi. `node --test` testi "başarısız TODO" olarak gösterir ama takımı kırmızıya çevirmez, böylece kanca kırmızı adımı da commit edebildi. Kod commit'i `todo` işaretini kaldırır ve test gerçekten geçer.
- `npm run eval`, `tests/golden_eval.json`'daki 37 soruyu (15 normal, 7 sınır, 10 saldırı/alan dışı, 5 farklı yazım) hem yalnız anahtar kelime yönlendiricisiyle hem de JEV+Gemini ile koşar ve `eval_report.md`'yi yeniden yazar.

## AI ajan beyanı

Bu ödevde Claude Code (Claude Opus 5.5, masaüstü uygulaması) kullanıldı.

**Nerede kullanıldı:** Planlama, SPEC taslağı, router/selector/serverless kodu, testler, eval koşucusu ve arayüz ajanla
yazıldı. Damıtmada ajan YouTube'da video aradı, transkript panelini okudu ve aralık önerdi. Video seçimi, aralıkların transkriptle
kontrolü, alan seçimi ve test sorularının dili benim kararım ve kontrolümdür. API anahtarlarını ajana vermedim. `.env` git dışında
kaldı ve Vercel ortam değişkenini kendim girdim.

**Ajanın "bitti" dediği ama bitmemiş olduğu yerler ve bunu ortaya çıkaran komutlar:**

1. **Gemini seçicisi "hazır" dendi ama canlıda hiç çalışmadı.** Birim testleri sahte LLM ile yeşildi. `node tests/run_eval.js --q "otobüste yanımdaki birden kendinden geçti"` komutu `gemini-3.1-flash-lite` için `HTTP503`, diğer model için `AbortError` (timeout) döndürdü. Model değiştirildi ve `thinkingLevel: "minimal"` eklendi (SPEC değişiklik günlüğünde).
2. **"Anahtar kelime katmanı doğru" dendi, ama** `node --test tests/` çıktısındaki `not ok … açık anahtar kelime` satırı "burnum kanıyor" sorusunun **dış kanama** klibine gittiğini gösterdi. Genel "kanıyor" kelimesi, burun klibinin dar anahtarını geçiyordu. Daha sonra arayüzde "burnum durmadan kanıyor" örneği aynı hatayı tekrar etti.
3. **İlk tam eval'de "eşikler tutuyor" beklentisi** `npm run eval` ile çürüdü. Top-1 %80'di ama 5 sınır sorusu 2,5 sn timeout'a takılıp fallback'e düştü ve p95 2515 ms çıktı. Çözüm hedged request ve 2,3 sn bütçe oldu.
4. **`maxOutputTokens` 120'den 60'a indirildiğinde ajan bunu "gecikme iyileştirmesi" olarak sundu.** `--q` denemesi `SyntaxError` (yarıda kesilen JSON) gösterdi ve değişiklik geri alındı.
5. **Arayüzdeki örnek düğmelerine** gerçekçi olmayan alan dışı sorular ("mercimek çorbası tarifi") konmuştu; bunu ben fark ettim. Gerçekçi bir alan dışı örnek ("en yakın nöbetçi eczane nerede") ararken `node tests/run_eval.js --q "en yakın nöbetçi eczane nerede"` komutu sorunun **havale/nöbet** klibine gittiğini gösterdi ("nobet" anahtarı "nöbetçi" kelimesini yakalıyordu). Anahtar daraltıldı ve `router.test.js`'e regresyon testi eklendi.

**Dürüstlük notu:** Bazı anahtar kelimeler altın setteki hatalar görüldükten sonra eklendi (bebek, göze batma, burun). Bu,
altın sete kısmen uyum sağlamak (overfitting) anlamına gelir. Bu yüzden raporda yalnız anahtar kelime yönlendiricisinin skoru da ayrıca
verildi. Maliyet, token sayısı × liste fiyatı ile tahmin edildi; ücretsiz katmanda gerçek ödeme $0'dır.
