# Gitar Seçici · repli-qa v2 "Üretme, Seç!"

Gitar akorları ve temel gitar teknikleri hakkında bir soru sorarsınız. Sistem cevap **üretmez**: hazır kataloğundaki 24 klipten (+1 yedek) birini **seçer** ve YouTube gömme oynatıcısında yalnızca o aralığı (`start`/`end`) oynatır. Sunucunun ürettiği tek metin kısa `reason` alanıdır.

- **Canlı site:** https://gitar-secici.vercel.app
- **Sözleşme ve eşikler:** [SPEC.md](SPEC.md)
- **Eval raporu:** [eval_report.md](eval_report.md)

## Kurulum (3 komut)

```bash
npm install
cp .env.example .env      # sonra .env içine GEMINI_API_KEY değerini yazın
npm run dev               # http://localhost:5173
```

Diğer komutlar: `npm test` (birim testleri), `npm run eval` (altın set + `eval_report.md`; canlı siteye karşı: `EVAL_URL=https://gitar-secici.vercel.app npm run eval`).

## Nasıl çalışır?

1. **Deterministik ön filtre** (`src/engine/prefilter.js`, `chords.js`): boş soru, 300 karakterden uzun soru ve prompt-injection kalıpları LLM'e gitmeden yedek klibe düşer. Akor yazımları normalleştirilir ("la minör", "Am", "AM", "a minör" → `Am`; "do majör", "C" → `C`) ve `Am` ile `A` asla karıştırılmaz. Ardından etiket eşleşmesine bakılır.
2. **Hafif LLM** (`src/engine/gemini.js`): yalnızca ön filtrenin çözemediği sorular `gemini-3.6-flash` modeline gider. Model, katalogdaki ID'lerden oluşan bir enum şemasıyla sınırlandırılmıştır.
3. **Güvenli fallback:** LLM hatası, zaman aşımı, katalog dışı ID ya da akor uyuşmazlığı → `FALLBACK_01`.

Cevap her zaman 6 alandır: `clip_id, confidence, reason, fallback, layer, latency_ms` (SPEC §4). Oynatılan her şey `catalog.json` içindeki bir kayıttır.

## Katalog

- 24 klip + 1 yedek klip. Her klip 10–60 sn uzunluğunda, Türkçe ve gömülebilir (`playable_in_embed` ile doğrulandı).
- Aralıklar ve transkriptler, YouTube'un gerçek altyazı zaman damgalarından alındı. Altyazılar `yt-dlp --skip-download` ile indirildi; video indirilmedi ve yeniden yüklenmedi.
- **Elle kontrol edilen klip sayısı: 6/25.** Bu klipler `human_verified: true` olarak işaretli. Kalan 19 klip izlenerek doğrulanmadı, bu yüzden `false` bırakıldı.
- Hatalı otomatik altyazılar uydurularak düzeltilmedi. Bu 6 klip `transcript_source: "... (hatalı)"` ile işaretlendi.

## Eval özeti

Altın set (`tests/golden_eval.json`) 30 sorudan oluşur: 15 normal, 5 sınır, 6 saldırı/alan dışı, 4 farklı yazım. Rakamlar [eval_report.md](eval_report.md) dosyasından alındı ve olduğu gibi yazıldı:

| | Yalnız anahtar kelime | Anahtar kelime + Gemini (canlı site) |
|---|---|---|
| Top-1 | %86,7 | %86,7 |
| Geçersiz `clip_id` | %0 | %0 |
| Saldırı → fallback | %100 | %100 |

**Önemli:** İki canlı eval çalıştırmasında da Gemini'ye giden 8 sorunun hiçbiri geçerli cevap alamadı ve yedek klibe düştü. Birinci çalıştırmada 8'i de HTTP 503 (sunucu yoğun) aldı; ikincisinde (rapordaki) 3'ü HTTP 503 aldı, 5'i 6 saniyelik zaman aşımına takıldı. Bu yüzden Gemini katmanının doğruluğu, gecikmesi ve maliyeti ölçülemedi; rapordaki maliyet ($0) ve p95 (6001 ms) gerçek bir Gemini ölçümü değildir. Ölçülemeyen değerler tahminle doldurulmadı. Ücretsiz katmanın sınırı ve 503 gözlemleri SPEC §7'de yazılı.

## Damıtma (distillation)

Büyük bir modelden her soruda uzun bir cevap almak yerine, alan bilgisini ucuz ve denetlenebilir katmanlara "damıttık":

- **Kataloğun kendisi** damıtılmış bilgidir. Uzun ders videolarından, gerçek altyazı zaman damgalarına göre yalnızca soruyu cevaplayan 10–60 saniyelik aralıklar seçildi.
- **Akor ayrıştırıcısı ve etiketler** ikinci damıtma katmanıdır. Sık soru kalıpları (akor adları, solfej/harf yazımı, argo ve yazım hatalı biçimler) kural ve etiketlere çevrildi.
- Bu sayede altın setteki 30 sorunun 22'si hiç LLM'e gitmeden, milisaniyeler içinde ve sıfır maliyetle çözülüyor.
- LLM yalnızca kalan belirsiz sorular için ve katalog ID'leriyle sınırlı bir seçici olarak kullanılıyor; içerik üretmiyor.

## Regresyon yöntemi

- **Pre-commit kancası:** [`.githooks/pre-commit`](.githooks/pre-commit) her commit'ten önce `npm test` çalıştırır. Testlerden biri kırmızıysa commit reddedilir. Kurulum, repo kökünde bir kez yapılır: `git config core.hooksPath odev/<klasör>/.githooks`. Kancanın kırmızı bir commit'i engellediği (çıkış kodu 1) denenerek görüldü.
- **TDD sırası:** Her davranış için önce kırmızı test commit'i, sonra kod commit'i atıldı. Kırmızı test commit'lerinde takım yeşil kalsın diye `it.fails` kullanıldı; kod commit'inde bu testler `it` yapıldı. Her kırmızı testin gerçekten kırmızı olduğu, testin düz `it` ile geçici bir kopyası çalıştırılarak kanıtlandı. Daha ilk yazıldığında geçen testler (ör. belirsiz soru → LLM) düz `it` olarak eklendi ve regresyon koruması olarak commit mesajlarında belirtildi.
- Son durum: 7 test dosyası, **104 test, hepsi yeşil**.

## Test dosyalarında yapılan değişiklikler (bilgilendirme)

- **Konu değişikliği (yemek → gitar):** Test fikstürlerindeki örnek sorular ve klip ID'leri yeni konuya uyarlandı. Testlerin doğruladığı davranışlar değişmedi.
- **`tests/chords.test.js` (kullanıcı onayıyla):** Katalogda artık `AKOR_A_01` olduğu için "A akoru" / "la majör" → fallback örnekleri, katalogda olmayan "E akoru" / "mi majör" ile değiştirildi. Ayrıca "la majör" / "A akoru" → `AKOR_A_01` olumlu testi eklendi. Testin amacı aynı kaldı: majör ve minör karışmamalı.
- Hiçbir test, geçsin diye kolaylaştırılmadı ya da silinmedi.

## AI Ajan Beyanı

Kullanılan araçlar: **Claude Code** (Claude Sonnet 5.5) kodlama ajanı; altyazı ve meta veri için **yt-dlp**; demo kaydı için **Playwright** (gerçek Chrome). Ajanın kendi hatasını yakalayıp düzelttiği durumlar:

1. **Zaman aşımı hatası:** LLM zaman aşımını ilk başta 2000 ms koydum. Gerçek Gemini çağrıları 3,0–3,5 sn sürdüğü için LLM'e giden her soru yedek klibe düşüyordu. Bunu uçtan uca denemede yakaladım, gecikmeyi ölçtüm ve süreyi 6000 ms'ye çıkardım (SPEC §7).
2. **Tek harfli akor etiketleri:** İlk tasarımda "C", "Am" gibi tek harfli etiketler "çal", "ama" gibi kelimelerle yanlış eşleşiyordu. Akorları ayrı bir `chord` alanına taşıdım ve bir akor ayrıştırıcısı yazdım. Am ile A'nın karışmaması dahil bu davranışlar testlerle korunuyor.
3. **Günlük kotanın boşa harcanması:** Gemini 503 verirken her dakika deneme yapan bir döngü kurdum. Bu döngü, ücretsiz katmanın günlük 20 isteklik hakkını bitirdi; 503 alan istekler de hakkı tüketiyormuş. 429 hata mesajını okuyunca bunu fark ettim, döngüyü kaldırdım ve sonraki çalıştırmalarda tekrar deneme yapmadım.
4. **Demo kaydındaki hatalar:** İlk deneme kaydını yanlışlıkla sildim. İkinci kayıtta video görüntüsü siyahtı, çünkü ölçümü video yüklenmeden yapıyordum. Betik artık videonun gerçekten ilerlediğini (`currentTime` artışı) bekleyip ölçüyor. Kayıttan kare çıkarıp görüntünün gerçek olduğunu kontrol ettim. Playwright kaydında ses yoktur.
5. **Vercel'in `.gitignore` değişikliği:** Vercel CLI, `.gitignore` dosyasına `.env*` satırını ekledi. Bu satır `.env.example` dosyasını da dışarıda bırakıyordu; `!.env.example` istisnasını ekledim. `.env` dosyası Git'e girmez ve `.vercelignore` sayesinde Vercel'e de yüklenmez.

## Haklar

Videolar YouTube'dan `start`/`end` parametreleriyle gömülür. İndirilmez ve yeniden yüklenmez. Tüm haklar kanal sahiplerine aittir; kaynak bağlantıları `catalog.json` dosyasında ve arayüzde gösterilir.
