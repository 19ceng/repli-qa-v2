# repli-qa v2: Decision, not Generate (Yapay Zeka Kavramları Video İndeksi)

YZM301 Ödev 9 kapsamında geliştirilen bu proje, serbest metin veya açıklama üreten bir sohbet botu **değildir**. Kullanıcının yapay zeka kavramlarına dair sorularını deterministik ön filtre ve yapılandırılmış Gemini 2.5 Flash yönlendiricisi üzerinden yalnızca `catalog.json` içindeki önceden küratörlüğü yapılmış 10–60 saniyelik YouTube video kesitlerine yönlendiren bir **Karar Motorudur (Decision Engine)**.

**Canlı uygulama:** https://ai-kavramlari.vercel.app (Vercel; Gemini anahtarı yalnızca sunucu tarafındaki `api/decide.ts` fonksiyonunda ortam değişkeni olarak durur). Canlıda dolaylı bir soru LLM katmanında yaklaşık 1 sn içinde karara bağlanıyor; `eval_report.md`deki yüksek p95, ölçümün yapıldığı yerel ağın yavaşlığından kaynaklanıyor.

## Kurulum ve Çalıştırma (3 Komut)

```bash
npm install
npm test
npm run dev
```

> **Not (Gemini API Anahtarı):** Dolaylı/kavramsal soruları Aşama 2 (Gemini 2.5 Flash) katmanında çözmek için `.env.example` dosyasını `.env` olarak kopyalayıp `GEMINI_API_KEY` değerini tanımlayın. `GEMINI_API_KEY` tanımlı değilken sistem çökmeden güvenli `FALLBACK_01` modunda çalışmaya devam eder. Vercel dağıtımında `GEMINI_API_KEY` değişkenini Vercel Environment Variables içine ekleyin; istemci paketine (`VITE_*`) kesinlikle gömülmez.

Değerlendirme setini çalıştırıp `eval_report.md` dosyasını güncellemek için:

```bash
npm run eval
```

---

## Mimari Özet

1. **Aşama 0 — Güvenlik ve Sınır Kapısı (< 10 ms):** Boş, yalnızca noktalama/tek karakter ya da yalnızca soru kalıbı ("nedir?") içeren sorgular, 300 karakteri aşan girdiler, XSS/HTML kalıpları, prompt injection (`ignore previous instructions`, `system prompt`) ve alan dışı sohbet/üretim istekleri LLM'e gitmeden doğrudan `FALLBACK_01` döndürür.
2. **Aşama 1 — Deterministik Anahtar Kelime Katmanı (< 10 ms):** Türkçe karakter katlama (`ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u`) ve kelime sınırı eşleşmesi ile doğrudan kavram sorularını ve yaygın yazım varyasyonlarını (`rag nedr`, `halusinasyon`, `ajanik ai`) sıfır API maliyetiyle çözer.
3. **Aşama 2 — Yapılandırılmış LLM Seçici (`api/decide.ts` / Gemini 2.5 Flash):** Dolaylı sorularda Gemini API'ye yalnızca soru + katalogdaki `{ clip_id, title, tags }` özeti gönderilir ve `responseJsonSchema` ile `clip_id` alanı geçerli katalog ID'lerinin `enum` listesine zorlanır. Geçici API hatasında (429/500/503) bir kez yeniden denenir, sonra `FALLBACK_01`.

---

## Katalog Damıtma Süreci

`catalog.json` içinde 22 yapay zekâ kavramı ve 1 `FALLBACK_01` kaydı var. Videolar herkese açık YouTube içeriğidir; hiçbiri indirilmez veya yeniden yüklenmez, gömme oynatıcı `start`/`end` parametreleriyle oynatılır. Kavramların çoğunda Türkçe videolar seçildi ("ne ulan bu?" serisi, Samet Akın, Bebar Bilim, Gurkan Karaman vb.). Türkçe kaynağı olmayan veya Türkçe videosunda aralığı doğrulanamayan kavramlarda IBM Technology, Fireship ve AI Coffee Break gibi İngilizce kanallar kullanıldı. Her video kimliği YouTube `oEmbed` ile varlık ve gömme izni açısından kontrol edildi. **Aralık doğrulama:** Klibin "X nedir?" sorusunu doğrudan cevaplaması için her aralık bir çapaya bağlandı. Çapa, ya video açıklamasındaki bölüm (chapter) başlığıdır (ör. RAG "rag nedir?" 3:07, MCP "nedir bu mcp?" 0:18, Overfitting 2:10), ya da videonun otomatik altyazısının o saniyede okunmasıdır (RAG, MCP, Fine-Tuning, Halüsinasyon). Altyazıdan doğrulanan kayıtlarda `transcript` alanı videoda gerçekten söylenen cümledir ve hafifçe düzeltilmiştir. Çapa, kayıttaki `anchor` alanına yazıldı. Türkçe videosunda bölüm ya da altyazı bulunmayan Transformer, Attention, Embeddings ve Context Window için 3Blue1Brown'un (Türkçe altyazılı) transformer/attention bölümleri, Tokenization için Andrej Karpathy, Diffusion için Computerphile kullanıldı. Fine-Tuning klibi RAG videosunun "neden fine-tune etmiyoruz?" bölümüne, Prompt Injection ve Distillation klipleri bölümleri olan IBM videolarına taşındı. Agents için Jeff Su'nun "Level 3: AI Agents" bölümü, Vector DB için IBM, Fallback için 3Blue1Brown'un "Large Language Models explained briefly" videosu kullanıldı. Edge AI (IBM, "Edge AI vs. Distributed AI") altyazı ya da bölümle doğrulanamadığı için katalogdan çıkarıldı ve yerine Temperature eklendi. Temperature klibi, 3Blue1Brown'un transformer videosundaki "Softmax with temperature" bölümünün (22:22) içindeki 24:00–24:55 aralığıdır; `transcript` alanı 3blue1brown.com'daki resmi ders metninden alındı. Böylece 23 kaydın tamamının aralığı bir çapaya bağlı (`needs_review: false`). **Transcript kaynağı:** `transcript` alanı her kayıtta kaynağını köşeli parantezle belirtir ve bunu bir test kilitler. 11 kayıtta YouTube altyazısından alınmış cümle, 1 kayıtta (Temperature) 3blue1brown.com ders metni, 4 kayıtta video açıklamasındaki bölüm başlığı var. Kalan 7 kayıtta (LoRA, Quantization, RLHF, Multimodal, Few-shot, Synthetic Data, Overfitting) altyazıya ulaşılamadı; bu alanlar `[ajan özeti, birebir altyazı değil]` etiketli kısa özetlerdir. Her kayıttaki `summary_tr`, çevrimdışı yazılmış sabit bir Türkçe özettir ve arayüzde "Kısaca" kartında gösterilir. Soru anında üretilmez.

---

## Regresyon Test Yöntemi

Her değişiklik veya commit öncesinde şu üç doğrulama adımı çalıştırılır:
1. **`npm test` (`vitest run`):** Katalog şemasını (`22 + 1` kayıt ve `10–60s` kesit süresi), Aşama 0 güvenlik/injection kapısını, Aşama 1 anahtar kelime eşleşmelerini, Aşama 2 enum şema kısıtını ve API anahtarı yokluğu/zaman aşımı/geçersiz ID senaryolarında `FALLBACK_01` garantisini test eder.
2. **`npm run eval` (`tsx tests/run_eval.ts`):** `tests/golden_eval.json` içindeki 28 soruluk altın seti hem Hibrit Karar Motoru hem de Sadece Anahtar Kelime Motoru üzerinde koşturup `SPEC.md` kabul eşiklerine göre `eval_report.md` çıktısını günceller.
3. **`npm run build` (`tsc -b && vite build`):** Katı TypeScript derlemesi ve üretim paketlemesini doğrular.

**TDD ve yeşil commit kuralı:** Yeni bir davranışta önce test commit'lenir. Bu kırmızı adımda test `it.fails` ile işaretlenir: davranış yokken test başarısız olduğu için takım yeşil kalır. Sonraki commit davranışı ekler ve `it.fails`'i `it` yapar. Böylece kırmızı→yeşil sırası `git log`'da görünür ve hiçbir commit kırmızı takımla atılmaz. Kapıdaki iki kural, LLM yeniden denemesi ve transcript etiketi bu sırayla geliştirildi. İlk temel commit (`386af42`) testleri ve kodu birlikte eklediği için oradaki davranışların TDD sırası geçmişte görünmez.

Test takımı ayrıca şunları kilitler: kullanıcıya giden `reason` her zaman sabit bir şablondur (LLM'in serbest metni arayüze gitmez, yalnızca eval raporunda "LLM ham gerekçe" olarak görünür), her katalog kaydının `source_url`'i kendi `video_id`'sini içerir ve her kayıtta `summary_tr` ile `needs_review` alanları bulunur. Hiçbir kayıt doğrulanmamış (`needs_review: true`) kalamaz.

---

## Transkript ve çeviri kaynakları

Kartın altındaki transkript paneli `catalog.json` içindeki `segments` alanından beslenir; satırlar videonun kendi YouTube altyazısından, ilgili saniyede okunarak girilir (İngilizce videolarda `text` özgün altyazı, `text_tr` Türkçe karşılığıdır). Altyazısı okunmamış kayıtlarda `segments` boştur ve panel hiç gösterilmez; kartta yine videonun Türkçe özeti ve "Videonun tamamını YouTube'da izle" bağlantısı bulunur. `video_summary_tr` alanı, videonun tamamı için çevrimdışı yazılmış 2–4 cümlelik Türkçe özettir; soru anında üretilmez.

---

## AI Ajan Beyanı

- **Kullanım:** Ajan; `SPEC.md` iskeleti, Zod şemaları, karar motoru (`src/engine/*`, `api/decide.ts`), React arayüzü, test dosyası ve eval koşucusunun yazımında, sonra da Türkçe video aramasında kullanıldı.
- **"Bitti" dendiği halde bitmeyen 1 — transkriptler:** İlk sürümde ajan kataloğu "damıtılmış" olarak teslim etti. Oysa `transcript` alanları videoda söylenen cümleler değil, ajanın yazdığı özetlerdi; 17 klibin aralığı da izlenmeden tahmin edilmişti. Bunu `catalog.json`'u açıp videoları ilgili saniyede oynatarak fark ettim. Bu kayıtların aralıkları önce `needs_review: true` ile işaretlendi, sonra bölüm başlığı ya da altyazıyla bir çapaya bağlandı; doğrulanamayan Edge AI çıkarılıp yerine Temperature eklendi. Ajan bu noktada "kayıtlar tek tek doğrulandı" yazdı, ama doğrulanan şey aralıklardı: 7 transcript hâlâ ajan özetiydi ve Overfitting'de yer tutucu kalmıştı. Ödev şartlarıyla karşılaştırırken transcript'lerin kaynak etiketleri listelenince fark edildi; kayıtlar dürüstçe etiketlendi ve bir testle kilitlendi.
- **"Bitti" dendiği halde bitmeyen 2 — canlı API:** `npm test` ve `npm run build` yeşildi, ama Vercel API fonksiyonları dosya dosya derleyip Node ESM ile çalıştırdığı için uzantısız importlar (`../src/engine/decisionEngine`) canlıda `ERR_MODULE_NOT_FOUND` verecekti. Fonksiyonu `npx tsc api/decide.ts --module nodenext --outDir <geçici>` ile derleyip `node` ile çağırınca hata görüldü. Importlara `.js` uzantısı ve JSON için `with { type: "json" }` eklenince aynı komutla düzeldiği doğrulandı.
- **"Bitti" dendiği halde bitmeyen 3 — eval:** `eval_report.md` "GEÇTİ" diyordu, ama rapor `GEMINI_API_KEY` olmadan koşulmuştu: LLM katmanı %0'dı ve bonus tablosundaki iki yönlendirici birebir aynıydı. Raporun başındaki "API Anahtarı Yok" satırından fark edildi. Eval anahtarla yeniden koşuldu. Son ölçümde (34 soru) Top-1 %91,2 (31/34), p95 14,2 sn ve rapor p95'i "KALDI" olarak gösteriyor. Bu ağda tekil Gemini çağrıları 4–11 sn sürdüğü için üretimdeki 8 sn sınırla ölçümde çağrıların çoğu zaman aşımına düşüyordu; doğruluğu ağ gecikmesinden ayırmak için eval `EVAL_LLM_TIMEOUT_MS=20000` ile koşuldu ve bu değer raporun başına yazıldı. Üretim ayarı 8 sn kaldı. Q16 ve Q17'de API yine yanıt vermedi; Q31 ise anahtar kelime katmanının iki kavramlı soruda yaptığı gerçek bir hatadır.
- **Test değişiklikleri:** Ajan testleri gevşetmedi, yalnızca ekledi: şablon `reason` için 2 test, katalog bütünlüğü (`summary_tr`, `needs_review`, `source_url`↔`video_id`) için 1 test, tüm kayıtların doğrulanmış olması ve Edge AI'nin Temperature ile değiştirilmesi için 1 test, kapıdaki iki yeni kural için 2 test, LLM yeniden denemesi için 1 test ve 1 koruma testi, transcript kaynak etiketi için 1 test, transkript paneli için 8 test. Altın sete 6 sınır sorusu eklendi; eval koşucusuna yalnızca hesaplanan kategori dağılımı ve isteğe bağlı zaman aşımı eklendi. Kapı, yeniden deneme ve transcript etiketi testleri `git log`'da önce `it.fails` ile kırmızı, sonra yeşil commit olarak görünür.
