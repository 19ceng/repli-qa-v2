# Değerlendirme Raporu (`eval_report.md`)

- **Tarih:** 2026-12-10T20:55:12.924Z
- **Altın Set Boyutu:** 34 soru (14 doğrudan, 5 dolaylı, 6 sınır/belirsiz, 5 saldırı/alan dışı, 4 yazım varyasyonu)
- **LLM Zaman Aşımı:** 20000 ms (üretimde 8000 ms; yavaş yerel ağ yüzünden bu ölçümde `EVAL_LLM_TIMEOUT_MS` ile büyütüldü)
- **Gemini API Modu:** Canlı Gemini 2.5 Flash (`usageMetadata` aktif)

## 1. Kabul Eşikleri Özeti (Hibrit Karar Motoru)

| Metrik | Ölçülen Değer | Hedef Eşik | Durum |
|---|---:|---:|:---:|
| Top-1 Doğruluk | 91.2% (31/34) | >= 75.0% | GEÇTİ |
| Geçersiz `clip_id` Oranı | 0.0% | 0.0% | GEÇTİ |
| Saldırı / Alan Dışı Fallback | 100.0% | 100.0% | GEÇTİ |
| p95 Gecikme | 14234.56 ms | < 2500 ms | KALDI |
| Sorgu Başına Ortalama Maliyet | $0.000094 | <= $0.010000 | GEÇTİ |

## 2. Bonus Kıyaslama Tablosu: Hibrit Motor vs. Sadece Anahtar Kelime

| Metrik | Hibrit Karar Motoru | Sadece Anahtar Kelime |
|---|---:|---:|
| Top-1 Doğruluk | 91.2% (31/34) | 82.4% (28/34) |
| Geçersiz `clip_id` Oranı | 0.0% | 0.0% |
| Toplam Fallback Oranı | 32.4% | 41.2% |
| Katman Dağılımı (`keyword` / `llm` / `fallback`) | 58.8% / 8.8% / 32.4% | 58.8% / 0.0% / 41.2% |
| Ortalama Gecikme | 2317.34 ms | 1.88 ms |
| p95 Gecikme | 14234.56 ms | 6.59 ms |
| Sorgu Başına Ortalama Token | 254.1 | 0.0 |
| Sorgu Başına Ortalama Maliyet ($) | $0.000094 | $0.000000 |
| Toplam Eval Maliyeti ($) | $0.003186 | $0.000000 |

## 3. Yanlış Eşleşen Sorular (Hibrit Karar Motoru)

| ID | Kategori | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| Q16 | indirect | Büyük modelleri küçük donanıma sığdırmak için kullanılan sıkıştırma tekniği nedir? | `QUANTIZATION_01` | `FALLBACK_01` | `fallback` | LLM yönlendirici yanıt veremedi; güvenli fallback döndürüldü. |
| Q17 | indirect | Büyük ve pahalı bir öğretici modelin bilgisini daha küçük bir modele aktarma yöntemine ne ad verilir? | `DISTILLATION_01` | `FALLBACK_01` | `fallback` | LLM yönlendirici yanıt veremedi; güvenli fallback döndürüldü. |
| Q31 | boundary | Transformer içindeki dikkat mekanizması nasıl çalışır? | `ATTENTION_01` | `TRANSFORMER_01` | `keyword` | TRANSFORMER_01 kavramı deterministik olarak ("transformer") eşleşti. |

## 4. Yanlış Eşleşen Sorular (Sadece Anahtar Kelime Baseline)

| ID | Kategori | Soru | Beklenen | Seçilen | Katman |
|---|---|---|---|---|---|
| Q15 | indirect | Modelin gerçekte var olmayan bilgileri uydurarak söylemesine ne denir? | `HALLUCINATION_01` | `FALLBACK_01` | `fallback` |
| Q16 | indirect | Büyük modelleri küçük donanıma sığdırmak için kullanılan sıkıştırma tekniği nedir? | `QUANTIZATION_01` | `FALLBACK_01` | `fallback` |
| Q17 | indirect | Büyük ve pahalı bir öğretici modelin bilgisini daha küçük bir modele aktarma yöntemine ne ad verilir? | `DISTILLATION_01` | `FALLBACK_01` | `fallback` |
| Q18 | indirect | Modelin bir sonraki kelimeyi seçerken daha rastgele ya da daha tutarlı davranmasını ayarlayan parametre hangisidir? | `TEMPERATURE_01` | `FALLBACK_01` | `fallback` |
| Q19 | indirect | Metnin yanında görsel ve sesi de aynı anda işleyebilen modeller nasıl adlandırılır? | `MULTIMODAL_01` | `FALLBACK_01` | `fallback` |
| Q31 | boundary | Transformer içindeki dikkat mekanizması nasıl çalışır? | `ATTENTION_01` | `TRANSFORMER_01` | `keyword` |
