# Mutfak Teknik Seçici (`251478082-mutfak-teknik-secici`)

> **Generate değil, decision.** Yemek tekniği sorunuza ("Havucu jülyen nasıl doğrarım?") cevap olarak metin yazılmaz. YouTube'daki hazır bir videonun **tam ilgili 20–60 saniyesi** seçilir ve oynatılır.

- **Canlı uygulama:** https://mutfak-teknik-secici.vercel.app
- **Demo video:** https://youtu.be/Onwh6F20Qt8 · çekim planı: [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md)
- **Sözleşme ve eşikler:** [`SPEC.md`](SPEC.md) · **Katalog:** [`catalog.json`](catalog.json) · **Ölçüm:** [`eval_report.md`](eval_report.md)

## Kurulum (3 komut)

Gereksinim: Node.js 20+. Bağımlılık yoktur, `npm install` gerekmez.

```bash
cd odev/251478082-mutfak-teknik-secici
npm test
npm run dev
```

`npm run dev` komutundan sonra tarayıcıda `http://127.0.0.1:3000` adresini açın. Eval için `node eval.js` komutu `eval_report.md` dosyasını yeniden üretir.

İsteğe bağlı LLM katmanı için `.env.example` dosyasını `.env` olarak kopyalayıp `OPENROUTER_API_KEY` değerini girin. Anahtar yoksa sistem deterministik modda çalışır: anahtar kelime katmanı ve güvenli fallback.

## Nasıl çalışır (JEV System One)

```text
Tarayıcı ── POST /api/route {"query"} ──▶ Vercel serverless (api/route.js)  ← anahtar yalnızca burada
   1a. Güvenlik kapısı: boş · >300 karakter · prompt injection · zararlı · alan dışı → fallback (LLM'e gitmez)
   1b. Anahtar kelime: ağırlıklı regex, skor ≥ 3 ve açık fark → layer=keyword
   2.  Belirsizse: OpenRouter qwen/qwen3.8-flash, JSON şeması + clip_id enum → layer=llm
   3.  Hata / zaman aşımı / NONE / katalog dışı id → GENEL_MUTFAK_FALLBACK (layer=fallback)
◀── {clip_id, confidence, reason, fallback, layer, latency_ms, usage, clip(katalog kaydının kendisi)}
Tarayıcı: bekleme döngüsü → YouTube IFrame oynatıcı (startSeconds=start_s, endSeconds=end_s)
```

- **Kaynaktan oynatma:** Videolar indirilmez ve yeniden yüklenmez. Her klip, sahibinin kanalından gömülü oynatıcıyla `start` / `end` aralığında oynar. Orijinal link arayüzde ve katalogda yazar.
- **Klip bilgileri:** Klibin altında kaynak linki, "Neden bu klip?", karar katmanı, karar gecikmesi (ms) ve güven skoru görünür.
- **Sunucuya ulaşılamazsa:** Tarayıcı yine yalnızca katalogdaki fallback kaydını oynatır.

## Katalog nasıl damıtıldı?

Videolar, YouTube'da Türkçe teknik sorgularıyla aranarak seçildi; örneğin "julienne doğrama tekniği", "blanşlama nedir", "poşe yumurta nasıl yapılır". Tercih edilenler şunlardı:

- tek bir tekniği gösteren,
- **kısa** (çoğu 20–125 sn),
- tanınmış kanallardan videolar: Temel Mutfak Teknikleri, Nefis Yemek Tarifleri, Dr. Oetker, Pakmaya, Arda'nın Mutfağı vb.

Yöntem ve sınırları:

- **Video doğrulaması:** 24 videonun hepsi YouTube oEmbed ucuyla doğrulandı. Hepsi gerçek, herkese açık ve gömülebilir (HTTP 200). Video ID'leri, kanal adları ve süreler YouTube arama sonuçlarından alındı.
- **Aralıklar:** 60 sn'den kısa videolarda aralık videonun tamamıdır (10 klip). Daha uzun videolarda aralık **ilk 60 saniyedir**. Bu kanalların kısa videoları tekniğe doğrudan girdiği için böyle seçildi. Ancak bu 14 aralığın içerik başlangıcı **henüz elle izlenerek doğrulanmadı**. Her kayıttaki `range_note` alanı bunu belirtir.
- **Transkriptler:** Transkriptler `tools/fetch_transcripts.py` ile çıkarılır. Araç `youtube-transcript-api` kullanır ve yalnızca `start_s..end_s` aralığına düşen altyazı satırlarını alır. Kodlama ajanının bulut ortamından YouTube altyazısına erişim engellendiği için bu adım öğrencinin bilgisayarında çalıştırılmalıdır. Şu an `transcript_status: "pending"` durumundadır.
- **Elle kontrol:** Bu teslimde elle izlenerek kontrol edilen klip sayısı **0**'dır (bkz. AI Ajan Beyanı). Ayrıca ajan, canlı sitede 7 örnek soruyu (6 teknik + 1 saldırı) /api/route ile denedi; 7'si de beklenen clip_id'yi döndürdü.

## Regresyon testi: her commit'ten önce tüm takım yeşil

- `.githooks/pre-commit` dosyası `npm test` çalıştırır. Takım kırmızıysa commit iptal edilir.
- Kurulum (repo kökünde, bir kez):

  ```bash
  git config core.hooksPath odev/251478082-mutfak-teknik-secici/.githooks
  ```

- Bu daldaki commit'ler, kodlama ajanı tarafından her commit'ten hemen önce `npm test` çalıştırılarak atıldı. Komut çıktısı commit öncesi kontrol edildi.
- **TDD istisnası:** Sommerville 8.2'deki "önce kırmızı test" adımının commit'leri bilinçli olarak kırmızıdır. Mesajlarında `test(RED)` yazar ve hemen ardından gelen `feat(GREEN)` commit'i takımı yeşile döndürür.
- **TDD ile yazılan üç davranış** (`tests/tdd_behaviors.test.js`):
  1. LLM katalog dışı `clip_id` döndürürse fallback devreye girer.
  2. Boş girdi LLM'e gitmeden fallback'e düşer.
  3. Üretim yasağı: cevap nesnesinde katalog dışı bir alan yoktur ve oynatılan nesne `catalog.json` kaydının birebir aynısıdır.

## Testler ve ölçüm

| Komut | Ne yapar |
|---|---|
| `npm test` | 21 birim / entegrasyon testi (`node:test`): kapı, kurallar, LLM istemi + şema (mock fetch), fallback yolları, API, katalog kuralları, TDD davranışları |
| `node eval.js` | `tests/golden_eval.json` (35 soru) → `eval_report.md` + `eval_results.json` |

Güncel sonuçlar `eval_report.md` dosyasındadır. Ölçüm geçmişi `docs/eval_history.md` dosyasındadır: ilk koşu %88,6; iki kural hatası düzeltildikten sonra %94,3. LLM kapalı ölçümde sorgu başına maliyet **0 $**'dır, çünkü dış API çağrısı yoktur. LLM'li maliyet ve gecikme, anahtar olmadığı için **ölçülmedi**; rapor bunu açıkça yazar.

## Canlı yayın (Vercel)

- **Yayın ayarları:** Vercel'de proje kök dizini `odev/251478082-mutfak-teknik-secici` olarak ayarlanır. `public/` statik olarak, `api/*.js` serverless fonksiyon olarak yayınlanır (`vercel.json`).
- **Anahtar:** İsteğe bağlı `OPENROUTER_API_KEY` yalnızca Vercel "Environment Variables" bölümüne girilir; repoya ve istemciye girmez.

## Bilinen sınırlamalar

- Transkriptler henüz çıkarılmadı ve 14 klibin "ilk 60 sn" aralığı elle doğrulanmadı (yukarıya bakın).
- LLM katmanı yalnızca mock testlerle doğrulandı. Canlı OpenRouter çağrısı, LLM'li Top-1, token ve maliyet ölçülmedi.
- Bonus kıyas (yalnızca keyword ile JEV System One) bu nedenle yapılmadı. `eval.js`, anahtar girildiğinde ikinci sütunu otomatik ekler.
- Kurallar altın sete bakılarak yazıldı, bu yüzden Top-1 iyimserdir. Yazım hatalı "sarmsak" gibi sorular kaçabilir (bkz. `eval_report.md`).
- Chiffonade klibi İngilizcedir (Martha Stewart). Türkçe kaynak bulunamadı.

## AI Ajan Beyanı

- **Kullanılan ajan ve adımlar:** Konu ("yemek teknikleri"; ajanın sunduğu üç seçenek arasından), Git izinleri ve yayın yöntemi öğrenci tarafından seçildi. Video arama ve doğrulama, `SPEC.md`, katalog, karar motoru, Vercel fonksiyonları, arayüz, testler, eval koşucusu ve belgeler **Claude Code (Anthropic)** ile hazırlandı. Kod öğrenci tarafından elle yazılmadı.
- **Ajanın "testler geçti" dediği ama gerçekte geçmeyen durum:** İlk test komutu `node --test tests/` idi. Node 22 bu komutta klasörü dosya sandığı için **hiçbir test çalıştırmadan** hata verdi. Ajan bunu `npm test` çıktısındaki `# pass 0 / # fail 1` satırından fark etti ve komutu `node --test "tests/*.test.js"` olarak düzeltti. Benzer bir durum geçen hafta da yaşanmıştı: ajan bekleme sesinin çalıştığını söylemişti. Öğrenci, uygulamayı Windows 11'de kendisi çalıştırınca sesin çıkmadığını tespit etti ve özellik kaldırıldı.
- **Ölçümle fark edilen hatalar:** `node eval.js` ilk koşuda %88,6 verdi. Bu koşu iki gerçek kural hatasını gösterdi: "sarımsak → sarımsağı" ünsüz yumuşaması, soruyu alan dışı sayıyordu; "soğan doğrarken gözüm yaşarıyor" sorusunda da iki klip eşit skor alıyordu. Bu kural hataları kodda düzeltildi; testler ve altın set değiştirilmedi. Kalan 2 hata raporda bırakıldı.
- **Doğrulanmamış olanlar:** Klipler öğrenci tarafından tek tek izlenmedi. Canlı yayın, ajan tarafından oturumsuz erişimle ve 7 örnek soruyla doğrulandı (hepsi doğru klip). Transkriptler ve canlı LLM ölçümü yapılmadı.
