# Diferansiyel Eval — DrawSelect (`241478076-drawselect`)

> **Durum:** Çevrimdışı hazırlık aşaması (canlı OpenRouter API anahtarı olmadan henüz harici model karşılaştırması koşulmadı).

## Amaç
Aynı 28 soruluk `tests/golden_eval.json` veri seti ve `SPEC.md` JSON sözleşmesi (`clip_id`, `confidence`, `reason`, `fallback`, `layer`, `latency_ms`) üzerinde iki aday LLM modelinin (`OPENROUTER_MODEL_A` vs `OPENROUTER_MODEL_B`) belirsiz sorgulardaki karar tutarlılığını, gecikmesini (`p95 ms`) ve sorgu başına maliyetini (`<= 0.01 USD`) karşılaştırmak.

## Yapılandırma (`.env.example`)
- **Model A:** `qwen/qwen-2.5-7b-instruct:free`
- **Model B:** `google/gemini-2.0-flash-001`
- **Canlı Çalıştırma Bayrağı:** `RUN_LIVE_DIFFERENTIAL_EVAL=false`

> Canlı model karşılaştırması yalnızca geçerli `OPENROUTER_API_KEY` sağlandığında ve sonraki geliştirme/damıtma aşamasında çalıştırılıp bu dosyaya gerçek ölçümler olarak eklenecektir.
