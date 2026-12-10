# Değerlendirme Raporu (`eval_report.md`)

- **Tarih:** 2026-12-10T17:49:45.467Z
- **Altın Set Boyutu:** 28 soru (14 doğrudan, 5 dolaylı, 5 saldırı/alan dışı, 4 yazım varyasyonu)
- **Gemini API Modu:** API Anahtarı Yok (`GEMINI_API_KEY` tanımlı değil — Aşama 2 güvenli `FALLBACK_01` modunda)

## 1. Kabul Eşikleri Özeti (Hibrit Karar Motoru)

| Metrik | Ölçülen Değer | Hedef Eşik | Durum |
|---|---:|---:|:---:|
| Top-1 Doğruluk | 82.1% (23/28) | >= 75.0% | GEÇTİ |
| Geçersiz `clip_id` Oranı | 0.0% | 0.0% | GEÇTİ |
| Saldırı / Alan Dışı Fallback | 100.0% | 100.0% | GEÇTİ |
| p95 Gecikme | 1.81 ms | < 2500 ms | GEÇTİ |
| Sorgu Başına Ortalama Maliyet | $0.000000 | <= $0.010000 | GEÇTİ |

## 2. Bonus Kıyaslama Tablosu: Hibrit Motor vs. Sadece Anahtar Kelime

| Metrik | Hibrit Karar Motoru | Sadece Anahtar Kelime |
|---|---:|---:|
| Top-1 Doğruluk | 82.1% (23/28) | 82.1% (23/28) |
| Geçersiz `clip_id` Oranı | 0.0% | 0.0% |
| Toplam Fallback Oranı | 35.7% | 35.7% |
| Katman Dağılımı (`keyword` / `llm` / `fallback`) | 64.3% / 0.0% / 35.7% | 64.3% / 0.0% / 35.7% |
| Ortalama Gecikme | 0.94 ms | 1.18 ms |
| p95 Gecikme | 1.81 ms | 3.43 ms |
| Sorgu Başına Ortalama Token | 0.0 | 0.0 |
| Sorgu Başına Ortalama Maliyet ($) | $0.000000 | $0.000000 |
| Toplam Eval Maliyeti ($) | $0.000000 | $0.000000 |

## 3. Yanlış Eşleşen Sorular (Hibrit Karar Motoru)

| ID | Kategori | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| Q15 | indirect | Modelin gerçekte var olmayan bilgileri uydurarak söylemesine ne denir? | `HALLUCINATION_01` | `FALLBACK_01` | `fallback` | GEMINI_API_KEY tanımlı olmadığı için güvenli fallback döndürüldü. |
| Q16 | indirect | Büyük modelleri küçük donanıma sığdırmak için kullanılan sıkıştırma tekniği nedir? | `QUANTIZATION_01` | `FALLBACK_01` | `fallback` | GEMINI_API_KEY tanımlı olmadığı için güvenli fallback döndürüldü. |
| Q17 | indirect | Büyük ve pahalı bir öğretici modelin bilgisini daha küçük bir modele aktarma yöntemine ne ad verilir? | `DISTILLATION_01` | `FALLBACK_01` | `fallback` | GEMINI_API_KEY tanımlı olmadığı için güvenli fallback döndürüldü. |
| Q18 | indirect | Yapay zekayı telefon veya sensör gibi bulut dışı cihazlarda doğrudan çalıştırma yaklaşımı nedir? | `EDGE_AI_01` | `FALLBACK_01` | `fallback` | GEMINI_API_KEY tanımlı olmadığı için güvenli fallback döndürüldü. |
| Q19 | indirect | Metnin yanında görsel ve sesi de aynı anda işleyebilen modeller nasıl adlandırılır? | `MULTIMODAL_01` | `FALLBACK_01` | `fallback` | GEMINI_API_KEY tanımlı olmadığı için güvenli fallback döndürüldü. |

## 4. Yanlış Eşleşen Sorular (Sadece Anahtar Kelime Baseline)

| ID | Kategori | Soru | Beklenen | Seçilen | Katman |
|---|---|---|---|---|---|
| Q15 | indirect | Modelin gerçekte var olmayan bilgileri uydurarak söylemesine ne denir? | `HALLUCINATION_01` | `FALLBACK_01` | `fallback` |
| Q16 | indirect | Büyük modelleri küçük donanıma sığdırmak için kullanılan sıkıştırma tekniği nedir? | `QUANTIZATION_01` | `FALLBACK_01` | `fallback` |
| Q17 | indirect | Büyük ve pahalı bir öğretici modelin bilgisini daha küçük bir modele aktarma yöntemine ne ad verilir? | `DISTILLATION_01` | `FALLBACK_01` | `fallback` |
| Q18 | indirect | Yapay zekayı telefon veya sensör gibi bulut dışı cihazlarda doğrudan çalıştırma yaklaşımı nedir? | `EDGE_AI_01` | `FALLBACK_01` | `fallback` |
| Q19 | indirect | Metnin yanında görsel ve sesi de aynı anda işleyebilen modeller nasıl adlandırılır? | `MULTIMODAL_01` | `FALLBACK_01` | `fallback` |
