# Mutfak Teknikleri — repli-qa v2 ("Üretme, Seç!")

Kullanıcı bir mutfak sorusu sorar; sistem **hiçbir şey üretmez**, `catalog.json` içinden en uygun YouTube klibini seçer ve yalnızca `start_s–end_s` aralığını oynatır. Karar katmanı (keyword / llm / fallback) ve gecikme arayüzde görünür.

- Canlı link: https://repli-qa-241478071-yemek-teknikleri.vercel.app/
- Demo video: https://drive.google.com/file/d/15kIBzmTMI738bNCmF5Ymj8rzSEj1ZloR/view?usp=sharing

## Kurulum (3 komut)

```bash
cd odev/241478071-yemek-teknikleri && cp .env.example .env   # GEMINI_API_KEY'i doldur (anahtarsız da çalışır: yalnızca keyword)
npm test                                                      # bağımlılık yok, Node >= 20
npm run dev                                                   # http://localhost:3000
```

Diğer komutlar: `npm run eval` (çevrimdışı), `npm run eval:llm` (LLM'li, `eval_report.md` yazar), `npm run check:catalog:strict` (teslim öncesi katalog denetimi).

## Mimari

```
soru ─▶ prefilter (boş/uzun/injection) ─▶ keyword (etiket, 1/df ağırlık) ─▶ LLM seçici (enum) ─▶ fallback klibi
          └───────── LLM'siz, ms ────────┘                                 └ hata/timeout/geçersiz id ┘
```

Vercel: proje kök dizini olarak `odev/241478071-yemek-teknikleri` seçilir; `public/` statik, `api/route.js` serverless fonksiyondur. API anahtarı yalnızca Vercel ortam değişkenindedir, istemciye gömülmez.

## Katalog nasıl damıtıldı

Katalog, Türkçe anlatımlı YouTube yemek videolarından elle seçilen 21 klip ve 1 fallback klibinden oluşur (toplam 22). Her videoyu kendim izledim, konuya uyan 10–60 sn'lik bölümün `start_s/end_s` saniyelerini kendim seçtim ve her klibi `verified: true` olarak işaretledim. Transkriptleri YouTube'un otomatik altyazısından kopyaladım ve seçtiğim aralığa göre kırptım; otomatik altyazıdaki yazım hatalarını bilerek düzeltmedim. Bazı videolarda (julienne, sarımsak, karamelize soğan, makarna al dente, domates soyma, nar soyma) konuşma olmadığı için transkript yerine `[Transkript yok ...]` notu var; brunoise klibinde anlatım ekrandaki yazılarla yapılıyor. Şefin kullandığı bazı teknikler için (chiffonade, mayonez) Türkçe uygun video bulamadığım için o klipleri kataloga almadım. Videolar indirilmedi; yalnızca gömme oynatıcı ve orijinal link kullanıldı.

## Regresyon yöntemi

Her commit öncesi tüm test takımı otomatik çalışır (pre-commit kancası). Tek seferlik kurulum, repo kökünden:

```bash
git config core.hooksPath odev/241478071-yemek-teknikleri/hooks
```

Test takımı kırmızıysa commit reddedilir. (Kırmızı-önce TDD commit'leri için ilk testleri `git commit --no-verify` ile atmak gerekir; bu bilinçli bir istisnadır ve commit mesajında belirtilir.)

## Sonuçlar

Ölçümler `eval_report.md` içindedir (Top-1, geçersiz id, fallback, katman dağılımı, gecikme, token ve maliyet, yanlış seçilenler, yönlendirici kıyaslaması).

Özet (32 soruluk altın set): yalnızca keyword yönlendirici Top-1 %96,9. Keyword + Gemini 3.5 Flash-Lite çalıştırmalarında Top-1 %93,8–96,9 arasında değişti; fark Gemini'nin zaman zaman `503 high demand` hatası vermesinden ve 2 sn zaman aşımından geliyor. Bu durumlarda sistem yanlış klip göstermek yerine güvenli fallback klibine düşer (geçersiz `clip_id` kullanıcıya hiç ulaşmadı). Altın set ile etiketler aynı kişi tarafından yazıldığı için bu oranlar iyimser olabilir. Maliyet, ücretli katman fiyatıyla (giriş $0,30, çıkış $2,50 / 1M token) hesaplanır; ücretsiz katmanda gerçek maliyet 0'dır.

## Test dosyalarında yapılan değişiklikler

Aşağıdaki değişiklikler PR açıklamasında da yazılıdır:

- `tests/golden_eval.json`: 3 soru silindi (fesleğen ince doğrama + iki mayonez sorusu). Neden: chiffonade ve mayonez klipleri için Türkçe video bulamadım, bu klipleri kataloktan çıkardım; beklenen klibi olmayan sorular kalırsa ölçüm anlamsız olurdu. Sorular başarısız oldukları için değil, katalog kapsamı değiştiği için silindi.
- `tests/helpers.js`: belirsiz soru örneği (`AMBIGUOUS_Q`) değiştirildi. Neden: önceki örnek (haşlama süresiyle ilgili soru) keyword katmanı tarafından zaten doğru çözülüyordu, bu yüzden "keyword kararsız, LLM'e gitmeli" senaryosunu test etmiyordu. Yeni örnek `soğan hakkında bilgi ver`. Testlerin beklentileri gevşetilmedi.

## AI ajan beyanı

- Proje iskeleti (src, api, public, scripts, tests, SPEC/README taslakları) Claude ile üretildi; videoları, saniye aralıklarını ve transkriptleri ben seçtim/yapıştırdım, katalog içeriği bana ait.
- Ajan "testler geçti" dedi, ama gerçekte katalog hazır değildi: `npm test` 27/27 yeşildi, ancak `npm run check:catalog:strict` ilk çalıştırmamda `0/22 klip hazır` dedi (eski, boş taslak `catalog.json` bende kalmıştı). Katalogu değiştirdikten sonra aynı komut `22/22` verdi.
- Ajan `npm run eval:llm` komutunu hazır saymıştı, ama `eval.js` `.env` dosyasını okumuyordu; çıktıdaki "API anahtarı yok" uyarısıyla fark ettim ve düzelttirdim.
- Ajanın varsayılan seçtiği Gemini modeli (`gemini-3.6-flash`) 2 sn zaman aşımına sığmadı; hata çıktısından anlayıp daha hızlı `gemini-3.5-flash-lite` modeline geçtim. Fiyatları Google'ın fiyat sayfasından kendim kontrol edip `.env` dosyasına girdim.
