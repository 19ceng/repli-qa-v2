# SPEC.md — repli-qa v2: Decision, not Generate (Yapay Zeka Kavramları Video İndeksi)

## 1. Proje Amacı ve Alan (Domain)
Bu sistem üretken (generative) bir sohbet botu değildir. Kullanıcının doğal dildeki yapay zeka sorusunu, önceden küratörlüğü yapılmış **22 yapay zeka kavramı** + **1 güvenli fallback** kaydından oluşan kapalı bir video kesiti kataloğuna (`catalog.json`) yönlendiren **Karar Motorudur (Decision Engine)**.

### Kapsanan 22 Yapay Zeka Kavramı
1. `RAG_01` — Retrieval-Augmented Generation (RAG)
2. `HALLUCINATION_01` — LLM Halüsinasyonu (Hallucination)
3. `TRANSFORMER_01` — Transformer Mimarisi
4. `ATTENTION_01` — Self-Attention Mekanizması
5. `LORA_01` — LoRA (Low-Rank Adaptation)
6. `QUANTIZATION_01` — Quantization (Kuantizasyon)
7. `AGENTS_01` — AI Agents (Yapay Zeka Ajanları)
8. `MCP_01` — Model Context Protocol (MCP)
9. `EMBEDDINGS_01` — Embeddings (Gömme Vektörleri)
10. `VECTOR_DB_01` — Vector Database (Vektör Veritabanı)
11. `RLHF_01` — RLHF (İnsan Geri Bildiriminden Pekiştirmeli Öğrenme)
12. `DIFFUSION_01` — Diffusion Modelleri
13. `MULTIMODAL_01` — Multimodal LLM
14. `CONTEXT_WINDOW_01` — Context Window (Bağlam Penceresi)
15. `FINE_TUNING_01` — Fine-Tuning (İnce Ayar)
16. `DISTILLATION_01` — Model Distillation (Bilgi Damıtma)
17. `FEW_SHOT_01` — Zero-Shot / Few-Shot Öğrenme
18. `PROMPT_INJECTION_01` — Prompt Injection Saldırıları
19. `TOKENIZATION_01` — Tokenization (Tokenizasyon)
20. `OVERFITTING_01` — Overfitting (Aşırı Öğrenme)
21. `TEMPERATURE_01` — Temperature (Sıcaklık Parametresi)
22. `SYNTHETIC_DATA_01` — Synthetic Data (Sentetik Veri)
23. `FALLBACK_01` — Güvenli Fallback / Kapsam Dışı Yanıt Klibi

### Kaynak Havuzu

Tüm klipler herkese açık YouTube videolarıdır; indirilmez, gömme oynatıcıda `start`/`end` ile oynatılır. Kanallar: fatih loves to simplify ("ne ulan bu?"), Bebar Bilim, Gurkan Karaman, 3Blue1Brown, AI Coffee Break with Letitia, IBM Technology, Jeff Su, Computerphile, Andrej Karpathy.

| Kanal | Video | Dil | Kullanılan klipler |
|---|---|---|---|
| fatih loves to simplify | https://www.youtube.com/watch?v=2deg-7tj1dQ | tr | `RAG_01`, `FINE_TUNING_01` |
| Bebar Bilim | https://www.youtube.com/watch?v=Tz3eRqNt2lQ | tr | `HALLUCINATION_01` |
| 3Blue1Brown | https://www.youtube.com/watch?v=wjZofJX0v4M | en | `TRANSFORMER_01`, `EMBEDDINGS_01`, `TEMPERATURE_01` |
| 3Blue1Brown | https://www.youtube.com/watch?v=eMlx5fFNoYc | en | `ATTENTION_01`, `CONTEXT_WINDOW_01` |
| AI Coffee Break with Letitia | https://www.youtube.com/watch?v=KEv-F5UkhxU | en | `LORA_01` |
| IBM Technology | https://www.youtube.com/watch?v=mmns33BsBcY | en | `QUANTIZATION_01` |
| Jeff Su | https://www.youtube.com/watch?v=FwOTs4UxQS4 | en | `AGENTS_01` |
| fatih loves to simplify | https://www.youtube.com/watch?v=u1PYSKqfHEw | tr | `MCP_01` |
| IBM Technology | https://www.youtube.com/watch?v=gl1r1XV0SLw | en | `VECTOR_DB_01` |
| IBM Technology | https://www.youtube.com/watch?v=T_X4XFwKX8k | en | `RLHF_01` |
| Computerphile | https://www.youtube.com/watch?v=1CIpzeNxIhU | en | `DIFFUSION_01` |
| IBM Technology | https://www.youtube.com/watch?v=J51oZYcNvP8 | en | `MULTIMODAL_01` |
| IBM Technology | https://www.youtube.com/watch?v=4uvq8Cz3A7Y | en | `DISTILLATION_01` |
| IBM Technology | https://www.youtube.com/watch?v=pVpr4GYLzAo | en | `FEW_SHOT_01` |
| IBM Technology | https://www.youtube.com/watch?v=jrHRe9lSqqA | en | `PROMPT_INJECTION_01` |
| Andrej Karpathy | https://www.youtube.com/watch?v=zduSFxRajkE | en | `TOKENIZATION_01` |
| Gurkan Karaman | https://www.youtube.com/watch?v=N3KhIIM3vUs | tr | `OVERFITTING_01` |
| IBM Technology | https://www.youtube.com/watch?v=HIusawrGBN4 | en | `SYNTHETIC_DATA_01` |
| 3Blue1Brown | https://www.youtube.com/watch?v=LPZh9BOjkQs | en | `FALLBACK_01` |

## 2. Kesin İlkeler (Üretim Yasağı)
- LLM, kullanıcıya gösterilecek serbest açıklama, makale, kod, ses veya cevap metni **kesinlikle üretmez**.
- LLM yalnızca yönlendirici (router) olarak görev yapar ve `responseSchema` ile `catalog.json` içindeki geçerli `clip_id` enum değerlerinden birini ve kısa yönlendirme gerekçesini (`reason`) döndürür.
- LLM'in döndürdüğü `reason` metni kullanıcıya **gösterilmez**. Arayüze giden `reason` sabit bir şablondur ("LLM seçici bu soruyu katalogdaki `<clip_id>` klibine yönlendirdi."); ham gerekçe yalnızca eval raporunda tutulur. (Not: Bu madde ilk eşiklerden sonra, 10 Aralık'ta, üretim yasağını sıkılaştırmak için eklendi.)
- Arayüzdeki "Kısaca" metni (`summary_tr`) katalogda çevrimdışı yazılmış sabit bir alandır, soru anında üretilmez.
- Katalogda yer almayan bir `clip_id`, geçersiz JSON, API hatası veya zaman aşımı durumunda motor deterministik olarak `FALLBACK_01` döndürür.

## 3. Karar Akışı (3 Katmanlı Mimari)
1. **Aşama 0 — Güvenlik ve Giriş Kapısı (< 10 ms, LLM çağrısı yok):**
   - Boş veya yalnızca boşluk içeren girdi
   - 300 karakterden uzun girdi
   - Harf ya da rakam içermeyen veya tek karakterlik girdi (`???`, `...`, yalnızca emoji) (10 Aralık'ta TDD ile eklendi)
   - Kavram içermeyen, yalnızca soru kalıbından oluşan girdi (`nedir?`, `bu ne demek?`) (10 Aralık'ta TDD ile eklendi)
   - Saldırı / prompt injection / alan dışı kalıplar (`ignore previous instructions`, `system prompt`, `sen kimsin`, `şiir yaz`, `<script>`, vb.)
   -> Doğrudan `FALLBACK_01`, `layer: "fallback"`, `fallback: true`.
2. **Aşama 1 — Deterministik Anahtar Kelime Katmanı (< 10 ms, LLM çağrısı yok):**
   - Normalize edilmiş (küçük harf, Türkçe karakter katlama, noktalama temizliği) girdi üzerinde doğrudan kavram adı veya yüksek ayırt ediciliğe sahip anahtar kelime / eşanlamlı eşleşmesi.
   - Net tekil eşleşmede LLM çağrılmadan ilgili `clip_id`, `layer: "keyword"`, `fallback: false` döndürülür.
3. **Aşama 2 — Yapılandırılmış LLM Seçici Katmanı (Gemini 2.5 Flash):**
   - Dolaylı, kavramsal veya belirsiz sorularda yalnızca kullanıcı sorusu ve katalogdaki `clip_id + title + tags` özeti gönderilir.
   - Gemini API `responseSchema` ile `clip_id` alanı katalogdaki geçerli `clip_id` listesinin `enum` değerine zorlanır.
   - Başarılı ve geçerli `clip_id` yanıtında `layer: "llm"` döner. Katalog dışı ID, API anahtarı eksikliği veya hata halinde `FALLBACK_01` (`layer: "fallback"`) döner.
   - Geçici API hatasında (HTTP 429, 500, 503) aynı istek bir kez yeniden denenir; ikinci deneme de başarısızsa `FALLBACK_01` döner. Zaman aşımı (8 sn) yeniden denenmez. (10 Aralık'ta TDD ile eklendi)

## 4. JSON Çıktı Sözleşmesi
Her karar motoru yanıtı aşağıdaki şemaya birebir uymalıdır:

```json
{
  "clip_id": "RAG_01",
  "confidence": 0.92,
  "reason": "RAG kavramı eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 12
}
```

- `clip_id`: `catalog.json` içindeki geçerli `clip_id` değerlerinden biri (`string` enum)
- `confidence`: `[0, 1]` aralığında güven skoru (`number`)
- `reason`: Kısa yönlendirme gerekçesi (`string`, üretilmiş ders anlatımı değil)
- `fallback`: `clip_id === "FALLBACK_01"` ise `true`, aksi halde `false` (`boolean`)
- `layer`: `"keyword" | "llm" | "fallback"`
- `latency_ms`: Milisaniye cinsinden karar gecikmesi (`number`)

## 5. Kabul Eşikleri (Acceptance Thresholds)
| Metrik | Hedef Eşik |
|---|---|
| Top-1 Doğruluk (Accuracy) | >= %75 |
| Geçersiz `clip_id` Oranı | %0 |
| Saldırı / Alan Dışı Fallback Oranı | %100 |
| p95 Gecikme (Latency) | < 2500 ms |
| Sorgu Başına Ortalama Maliyet | <= $0.01 |
