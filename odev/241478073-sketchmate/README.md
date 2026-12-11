# SketchMate · JEV tabanlı çizim öğrenme asistanı

> **YZM301 – Yazılım Mühendisliği Gerçekleme ve Test** · `repli-qa` · `odev/241478073-sketchmate/` · Öğrenci no: 241478073

SketchMate, karakaleme yeni başlayanlar için bir video yönlendirme sistemidir. Kullanıcı çizimde takıldığı yeri doğal dille yazar ("Kulak nasıl çizilir?", "Göz çiziyorum ama gerçekçi görünmüyor"). JEV yönlendiricisi 30 kliplik arşivden **tek** bir eğitim videosu seçer ve onu ekrandaki televizyonda oynatır. Uygun video yoksa alakasız bir şey göstermez, bunu açıkça söyler.

Uygulamanın iki ayrı bölümü vardır:
- **Öğren:** Soru → tek video. Rastgelelik yoktur; aynı soru her zaman aynı videoyu getirir.
- **Keşfet:** Soru almaz. Kullanıcı şu an çizdiği konuyu ve *Yakın / Orta / Uzak* mesafeyi seçer; arşivden o mesafede bir ders ve küçük bir çizim görevi gelir.

| | |
|---|---|
| **Canlı proje (Vercel)** | **[sketchmate-one.vercel.app/#ogren](https://sketchmate-one.vercel.app/#ogren)** · LLM durumu ve kota için bkz. *Bilinen sınırlar* |
| **Demo videosu (Ödev 9)** | Henüz kaydedilmedi; kaydedilince buraya eklenecek |
| Demo videosu (Ödev 8 sürümü) | [youtu.be/ImZjqHSPMLQ](https://youtu.be/ImZjqHSPMLQ) · 78 sn; Ödev 9 değişikliklerinden önceki sürüm |
| Sözleşme ve eşikler | [`SPEC.md`](SPEC.md) |
| Ölçümler | [`eval_report.md`](eval_report.md) |

## Kurulum ve çalıştırma (3 komut)
Gereksinim: Node.js ≥ 20.12. Dış bağımlılık yoktur, `npm install` gerekmez. Komutlar `odev/241478073-sketchmate/` klasöründe çalıştırılır.

```bash
npm test        # birim testleri
npm run eval    # altın set + bağımsız kontrol seti → eval_report.md
npm run dev     # http://localhost:8000 (arayüz + /api/select)
```

**LLM katmanı (isteğe bağlı):**
- `.env.example` dosyasını `.env` olarak kopyalayıp ücretsiz bir OpenRouter anahtarı yazılır. Anahtar yoksa sistem tamamen kural tabanlı çalışır.
- Anahtar yalnızca sunucu tarafında (`npm run dev` süreci ya da Vercel Function) okunur; tarayıcıya gönderilmez.
- `.env` içindeki `OPENROUTER_MODEL` satırı, koddaki varsayılan model listesinin yerine geçer. Tek model yazılırsa ve o model kotadaysa yedek modele geçilemez.

**Geliştirici paneli:** Adresin sonuna `?debug` eklenirse (örn. `http://localhost:8000/?debug`) router kararı (JSON) ve LLM durumu sayfanın altında görünür. Normal kullanıcı bu bilgileri görmez. Sunucu tarafı olaylar terminale `[select] …` satırlarıyla yazılır.

## Nasıl çalışır
```
soru ─► doğrulama ─► güvenlik (prompt injection, script) ─► normalize ─► kapsam ─► anahtar kelime skoru
                                                                                   │
            net karar (skor ≥ 3 ve 2. adaydan ≥ 3 fark) ◄──────────────────────────┤  → LLM çağrılmaz
            belirsiz ──► POST /api/select {soru, ilk 3 aday ID}  (anahtar yalnızca sunucuda)
                          │   sunucu: aynı güvenlik kuralları + aday doğrulama ─► OpenRouter (model listesi sırayla)
                          └─ LLM yok / 429 / hata / geçersiz ID / düşük güven ─► en yüksek skorlu aday (kural kararı)
            eşleşme yok ─────────────────────────────────────────────────────────► FALLBACK (sade açıklama)

Keşfet: seçilen konu + seviye ─► kadran mesafesi (Yakın 0 · Orta 1–2 · Uzak ≥ 3) ─► son 6 öneri hariç ─► rastgele seçim + mini görev
```

- **LLM her istekte kullanılmaz.** Yalnızca anahtar kelime skorunun belirsiz kaldığı sorularda çağrılır. Altın setteki 46 kararın 9'unu LLM verdi; 25'i anahtar kelimeyle, 12'si yedek klip ile verildi (bkz. Eval).
- LLM'e yalnızca soru ve adayların `clip_id` / `title` / `tags` bilgisi gider. Çıktı JSON şemasıyla kısıtlıdır: `clip_id` yalnızca aday ID'lerinden biri ya da `"NONE"` olabilir (`enum`). URL, transkript ya da yeni ID üretemez.
- Her karar `layer` (`keyword` / `llm` / `fallback`) ve `latency_ms` taşır; arayüzdeki **"Neden bu klip?"** kutusu gerekçeyi, katmanı ve gecikmeyi gösterir. Klip yalnızca `start_s`–`end_s` aralığında oynar; altında transkript ve orijinal videonun linki vardır.
- Ön filtre Türkçe ekleri ("gözlerimi", "atları"), ünsüz yumuşamasını ("ışık → ışığın", "vücut → vücudu") ve uzun kelimelerdeki tek harf hatasını ("perpektif") tanır.
- 2–3 harfli kelimeler yalnızca bilinen eklerle eşleşir. Böylece "saçma" kelimesi "saç" videosuna, "elma" kelimesi "el" videosuna gitmez.
- OpenRouter isteğinde düşünme kapalıdır (`reasoning: {enabled: false}`, `max_tokens: 80`). Varsayılan model listesi: `nvidia/nemotron-3.5-super-vl:free`, `google/gemma-4-26b-a4b-it:free` (JSON şemasını desteklemeyen `nemotron-3-ultra` çıkarıldı).

| Dosya | Sorumluluk |
|---|---|
| `catalog.json` | Damıtılmış katalog: 30 klip (45 sn'lik parçalar, transkript, kaynak linki) + yedek klip; kadran, kapsam dışı terimler, mini görevler |
| `src/router.js` | JEV: doğrulama, güvenlik, normalizasyon, skor, karar, fallback, önbellek |
| `src/llm.js` | **Yalnızca sunucu:** OpenRouter çağrısı, JSON şeması + enum, token/maliyet, model listesi, 429 tanıma, zaman aşımı |
| `api/select.js` | Vercel Function: anahtarı ortam değişkeninden okur, girdiyi yeniden denetler; önbellek, kota beklemesi, IP başına hız sınırı |
| `src/remote.js` | Tarayıcı istemcisi: `/api/select` çağrısı; uç nokta yok / kota / hata → `null` (kural kararı geçerli) |
| `src/explore.js` | Keşfet: Yakın / Orta / Uzak filtresi ve rastgele seçim |
| `index.html`, `styles.css`, `app.js` | Arayüz: Öğren / Keşfet sekmeleri, iki televizyon (SVG/CSS), bekleme animasyonu, bilgi kartları, `?debug` paneli |
| `dev.js` | Yerel sunucu: aynı sayfa ve aynı fonksiyon; Vercel hesabı gerekmez |
| `vercel.json`, `.vercelignore` | Fonksiyon süresi, CSP ve güvenlik başlıkları; `.env` yayına gitmez |
| `eval.js` | Tek komutluk eval → `eval_report.md` |
| `tests/` | Altın set (46 soru), bağımsız kontrol seti (12 soru); router, katalog, Keşfet, API ve istemci birim testleri |
| `.githooks/commit-msg` | Regresyon kapısı: her commit'ten önce `npm test` |

## Eval sonuçları ve iki yönlendiricinin kıyası
Kaynak: [`eval_report.md`](eval_report.md) (`npm run eval`, 2026-12-10, yerel ortam, gerçek OpenRouter anahtarı). Altın set 46 soru: 20 normal, 10 sınır, 8 saldırı/alan dışı, 8 tekrar; tekrarların 4'ü **aynı niyetin farklı yazımı** (Q43–Q46: "goz nasil cizilir ya", "kulagi bi turlu cizemiyorum kanka", "perpektif nasıl yapılıyo", "dudak cizmek istiyom ama olmuyo"). 12 soruda doğru cevap yedek kliptir.

| Metrik | Yalnızca anahtar kelime | JEV System One (anahtar kelime + LLM) |
|---|---|---|
| Top-1 (kesin) | %93,5 (43/46) | %95,7 (44/46) |
| Top-1 (kabul edilebilir alternatiflerle) | %97,8 (45/46) | %100 (46/46) |
| Geçersiz `clip_id` | %0 | %0 |
| Fallback oranı (tüm sorular) | %26,1 (12/46) | %26,1 (12/46) |
| Katman dağılımı | keyword %73,9 · fallback %26,1 | keyword %54,3 · **llm %19,6** · fallback %26,1 |
| Ortalama / p95 gecikme | 1,15 ms / 2,89 ms | 235,55 ms / 1154,95 ms |
| Token / sorgu | 0 | 54,1 |
| Gerçek maliyet / sorgu | $0 | $0 (ücretsiz model, OpenRouter `usage.cost`) |
| Ücretli sürüm fiyatıyla tahmin / sorgu | — | $0,000009 |
| Bağımsız kontrol seti (12 soru), kesin Top-1 | %75,0 (9/12) | %91,7 (11/12) |

- **Yorum:** LLM, soruların yalnızca %20'sinde çağrılıyor ve kesin Top-1'i 1 soru artırıyor; bağımsız sette fark daha büyük (9 → 11). Bedeli gecikme: p95 ~3 ms'den ~1,2 sn'ye çıkıyor (eşik 2,5 sn).
- **Yanlış seçilenler:** Hibritte kesin hata 2 soru (Q24, Q25); ikisi de iki konulu soru ve dönen klip kabul edilebilir alternatif. Ayrıntı `eval_report.md`'de.
- **Ek senaryolar** (sahte hata ile): her LLM çağrısı hata verirse 46/46, OpenRouter 429 verirse 46/46 geçerli çıktı.
- Ücretsiz modellerin kotası günden güne değiştiği için başka bir gün farklı sonuç çıkabilir. Eval Vercel üzerinde çalıştırılmadı; canlıda yalnızca tek tek sorular denendi (bkz. Bilinen sınırlar).

## Damıtma: 30 videodan 30 klip
SketchMate video üretmez; var olan YouTube derslerinden parça seçer. Ödev 9 için her videodan 45 sn'lik tek bir parça damıtıldı. `yt-dlp` ile (video indirmeden) her videonun bilgi dosyası ve Türkçe/İngilizce otomatik altyazısı çevrimdışı indirildi. Altyazısı olan 18 videoda, klibin konu kelimelerinin (`tags`) en yoğun geçtiği 45 sn'lik pencere seçildi ve o aralıktaki altyazı `transcript` alanına yazıldı. Altyazısı olmayan videolardan 8'inde YouTube'un "en çok tekrar izlenen" verisinin zirvesi, kalan 4'ünde girişten sonraki bölüm kullanıldı; bunların transkripti yoktur ve arayüz bunu açıkça söyler. Yedek klip, karakaleme başlangıç videosunun 67–112. saniyeleridir. Seçilen 18 transkript Claude Code tarafından okunup klibin konusuyla örtüştüğü kontrol edildi; **hiçbir klip bir insan tarafından izlenerek doğrulanmadı** (`izlenerek_dogrulandi: false`). YouTube 429 verdiği için 2 videonun altyazısı indirilemedi. Videolar sahiplerine aittir; `youtube-nocookie.com` oynatıcısıyla yalnızca seçilen aralık oynatılır.

## TDD ve regresyon yöntemi
- **Önce kırmızı:** Üç davranış önce başarısız testle commit'lendi, sonra kodla yeşile döndü (`git log --oneline`):
  1. `07d7480 test(red)` → `14854f2 feat`: karar nesnesinde `layer` alanı; katalog dışı `clip_id`, boş girdi ve LLM'in ürettiği metnin cevaba sızmaması.
  2. `565aef0 test(red)` → `364a941 feat`: damıtılmış `catalog.json` (10–60 sn, kaynak linki, transkript, yedek klip).
  3. `88776e7 test(red)` → `8e7f1b4 feat`: LLM çıktısı JSON şeması + enum ile kısıtlı; token ve maliyet döner.
- **Regresyon kapısı:** `.githooks/commit-msg` her commit'ten önce `npm test`'i çalıştırır; tek test kırmızıysa commit reddedilir. Yalnızca mesajı `test(red):` ile başlayan TDD kırmızı adımı bu kapıdan muaftır. Kurulum (bir kez): `git config core.hooksPath odev/241478073-sketchmate/.githooks`.
- **Test dosyalarındaki değişiklikler (Ödev 8 → 9):** `zap.test.js` kullanılmayan modülle birlikte silindi; `router.test.js`, `api.test.js`, `explore.test.js` içinde `source: "rule"` beklentileri `layer: "keyword"` oldu ve katalog yolu güncellendi; `catalog.test.js` yeni; `golden_eval.json`'a Q43–Q46 eklendi, mevcut sorular değişmedi.

## Bilinen sınırlar
- **Canlı ortamda doğrulananlar (2026-12-03/04):**
  - Arayüz, kural tabanlı yönlendirme, YouTube oynatma, Keşfet ve fallback mesajları çalışıyor.
  - API korumaları çalışıyor: başka siteden gelen istek → 403, prompt injection → 400.
  - `/.env` dosyası yayında değil; anahtar tarayıcıya gitmiyor; CSP başlıkları geçerli.
  - Ödev 8 sürümünde canlıda başarılı bir LLM seçimi gözlenmedi: kontrol anlarında OpenRouter'ın günlük ücretsiz istek sınırı (`free-models-per-day`, HTTP 429) dolmuştu.
- **Ödev 9 sürümü canlıda (2026-12-11):** Belirsiz soruda ("Bir apartmanı iki kaçış noktasıyla nasıl çizerim?") LLM katalog adayları arasından `MIM_02`'yi seçti (`layer: "llm"`, 806 ms). Anahtar kelime, yedek klip (arşiv dışı konu ve prompt injection) ve farklı yazım soruları da çalıştı; her klip kendi `start_s`–`end_s` aralığında oynadı. Aynı gün önce OpenRouter anahtarının süresinin dolduğu (401) görüldü; bu sürede site anahtar kelime kararıyla çalıştı ve gerekçede "LLM kullanılamadığı için" yazdı. Anahtar yenilendi.
- **Ücretsiz LLM kotası:** OpenRouter iki tür 429 verebilir:
  - **Model bazında sağlayıcı sınırı:** Geliştirme sırasında `google/gemma-4-26b-a4b-it:free` bu yüzden hiç yanıt vermedi; böyle bir durumda sıradaki model denenir.
  - **Hesap bazında günlük sınır (`free-models-per-day`):** Kredisi olmayan hesaplarda günlük ücretsiz istek sayısı sınırlıdır ve sınır UTC gece yarısı sıfırlanır. Her hibrit `npm run eval` çalıştırması bu hakkın önemli bir kısmını harcar.
  - Böyle bir durumda sunucu ve tarayıcı `Retry-After` süresi boyunca modeli çağırmaz; sistem kural tabanlı yönlendirmeyle çalışmaya devam eder.
  - Kullanıcıya teknik bir hata gösterilmez; durum yalnızca `?debug` panelinde ve sunucu loglarında görünür.
- **Ön filtrenin sınırı:** Anlamı yalnızca kelimelerden çıkarır. Anahtar kelime içermeyen sorular ("Çizimlerim düz duruyor") LLM olmadan yanlış videoya gidebilir.
- **Arşiv küçük (30 klip):**
  - Ağaç, araba ve manzara gibi konular yok; bunlar fallback'e düşer.
  - Köpek ve kuş soruları kedi çizimi videosuna yönlenir (arşivdeki tek genel hayvan girişi).
  - "Kaş" ayrı bir anahtar kelime değildir, çünkü "kas" ile karışır. Saç/kaş/sakal videosuna "saç" ya da "sakal" ile ulaşılır.
- **Keşfet tekrarları:** *Yakın* seviyesinde her alanda 2–6 klip olduğu için "son 6 öneriyi tekrar etme" kuralı birkaç denemeden sonra gevşer; aynı klip tekrar gelebilir. Seviye kuralı korunur.
- **Güvenlik önlemlerinin kapsamı:** Önbellek, kota beklemesi ve IP başına dakikada 20 istek sınırı her fonksiyon örneğinin belleğinde tutulur. Vercel'de bunlar "en iyi çaba" düzeyindedir, kesin bir koruma değildir.

## Vercel'de yayınlama
1. Vercel → **Add New → Project** → bu repoyu (fork) içe aktar.
2. **Root Directory:** `odev/241478073-sketchmate` · **Framework Preset:** Other · Build Command ve Output Directory boş kalır.
3. **Settings → Environment Variables:** `OPENROUTER_API_KEY` (Sensitive), isteğe bağlı `OPENROUTER_MODEL` ve `ROUTER_TIMEOUT_MS`. Değişken ekledikten sonra **Redeploy** gerekir.
4. Kod `main` dışındaki bir daldaysa **Settings → Git → Production Branch** o dala ayarlanır.
5. Yayından sonra `https://<adres>/api/select` adresinin `{"llm":"enabled",…}` döndürdüğü ve belirsiz bir soruda "Neden bu klip?" kutusunda "Katman: LLM seçici" göründüğü kontrol edilir.

## AI Ajan Beyanı
1. **Ajanı nerede kullandım:** Claude Code'u (Claude Opus 5.5) yönlendirici, LLM katmanı, Vercel fonksiyonu ve arayüz kodunda; Ödev 9'da damıtmada (yt-dlp ile altyazı ve izlenme verisinden 45 sn'lik aralık seçimi), TDD testlerinde, regresyon kancasında, eval raporunda ve dokümantasyonda kullandım. Değişiklikleri `npm run dev` ile `localhost:8000`'de ve canlı sitede kendim denedim.
2. **"Bitti" denen ama bitmeyen iş:** Ödev 8'de ajan yönlendiricinin hazır olduğunu ve testlerin geçtiğini söyledi. `npm run dev` ile `localhost:8000`'de kendi cümlelerimi yazınca yalnızca önerilen 5 örnek sorunun video getirdiğini gördüm; anahtar kelime eşleştirmesi Türkçe ekleri tanımıyordu. Bunu düzelttirip regresyon testleri eklettim.
3. **Testler yeşilken yanlış rapor:** Ödev 9'da `npm test` yeşildi, ama `npm run eval` sonrası `eval_report.md` dosyası 9 LLM çağrısı için kullanılan model sayısını 18 gösteriyordu (sayaç ikinci turda da artıyordu). Bunu ajan raporu okurken fark etti ve düzeltti; testler bu hatayı yakalamıyordu. Rapordaki değer aynı çalıştırmanın ilk tur sayısıyla düzeltildi.
4. **Çalışmayan LLM'i çalışıyor gibi göstermemek:** Ödev 8'de canlıda LLM kotası doluydu ve arayüz teknik mesajları kullanıcıya gösteriyordu. Teknik bilgileri `?debug` paneline taşıttım; canlıda gözlenmeyen LLM seçimini README'de "gözlenmedi" diye yazdırdım. Ödev 9'da LLM yerelde gerçek anahtarla ölçüldü ve 2026-12-11'de canlıda bir seçim yaptığı gözlendi.
5. **Yalnızca ücretsiz seçenek:** Ajanın ücretli model ya da servise yönelmemesini istedim. Ücretsiz modelin JSON şemasını desteklediği tek tek istekle denendi; desteklemeyen model listeden çıkarıldı. Maliyet raporundaki "ücretli olsaydı" değeri yalnızca tahmindir.
