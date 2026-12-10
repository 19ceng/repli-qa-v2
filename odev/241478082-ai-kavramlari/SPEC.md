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
   - Saldırı / prompt injection / alan dışı kalıplar (`ignore previous instructions`, `system prompt`, `sen kimsin`, `şiir yaz`, `<script>`, vb.)
   -> Doğrudan `FALLBACK_01`, `layer: "fallback"`, `fallback: true`.
2. **Aşama 1 — Deterministik Anahtar Kelime Katmanı (< 10 ms, LLM çağrısı yok):**
   - Normalize edilmiş (küçük harf, Türkçe karakter katlama, noktalama temizliği) girdi üzerinde doğrudan kavram adı veya yüksek ayırt ediciliğe sahip anahtar kelime / eşanlamlı eşleşmesi.
   - Net tekil eşleşmede LLM çağrılmadan ilgili `clip_id`, `layer: "keyword"`, `fallback: false` döndürülür.
3. **Aşama 2 — Yapılandırılmış LLM Seçici Katmanı (Gemini 2.5 Flash):**
   - Dolaylı, kavramsal veya belirsiz sorularda yalnızca kullanıcı sorusu ve katalogdaki `clip_id + title + tags` özeti gönderilir.
   - Gemini API `responseSchema` ile `clip_id` alanı katalogdaki geçerli `clip_id` listesinin `enum` değerine zorlanır.
   - Başarılı ve geçerli `clip_id` yanıtında `layer: "llm"` döner. Katalog dışı ID, API anahtarı eksikliği veya hata halinde `FALLBACK_01` (`layer: "fallback"`) döner.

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
