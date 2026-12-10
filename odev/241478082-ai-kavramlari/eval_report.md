# Değerlendirme Raporu (`eval_report.md`)

- **Tarih:** 2026-12-10T19:50:53.651Z
- **Altın Set Boyutu:** 28 soru (14 doğrudan, 5 dolaylı, 5 saldırı/alan dışı, 4 yazım varyasyonu)
- **Gemini API Modu:** Canlı Gemini 2.5 Flash (`usageMetadata` aktif)

## 1. Kabul Eşikleri Özeti (Hibrit Karar Motoru)

| Metrik | Ölçülen Değer | Hedef Eşik | Durum |
|---|---:|---:|:---:|
| Top-1 Doğruluk | 96.4% (27/28) | >= 75.0% | GEÇTİ |
| Geçersiz `clip_id` Oranı | 0.0% | 0.0% | GEÇTİ |
| Saldırı / Alan Dışı Fallback | 100.0% | 100.0% | GEÇTİ |
| p95 Gecikme | 4850.10 ms | < 2500 ms | KALDI |
| Sorgu Başına Ortalama Maliyet | $0.000091 | <= $0.010000 | GEÇTİ |

## 2. Bonus Kıyaslama Tablosu: Hibrit Motor vs. Sadece Anahtar Kelime

| Metrik | Hibrit Karar Motoru | Sadece Anahtar Kelime |
|---|---:|---:|
| Top-1 Doğruluk | 96.4% (27/28) | 82.1% (23/28) |
| Geçersiz `clip_id` Oranı | 0.0% | 0.0% |
| Toplam Fallback Oranı | 21.4% | 35.7% |
| Katman Dağılımı (`keyword` / `llm` / `fallback`) | 64.3% / 14.3% / 21.4% | 64.3% / 0.0% / 35.7% |
| Ortalama Gecikme | 636.37 ms | 2.99 ms |
| p95 Gecikme | 4850.10 ms | 11.59 ms |
| Sorgu Başına Ortalama Token | 247.8 | 0.0 |
| Sorgu Başına Ortalama Maliyet ($) | $0.000091 | $0.000000 |
| Toplam Eval Maliyeti ($) | $0.002561 | $0.000000 |

## 3. Yanlış Eşleşen Sorular (Hibrit Karar Motoru)

| ID | Kategori | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| Q16 | indirect | Büyük modelleri küçük donanıma sığdırmak için kullanılan sıkıştırma tekniği nedir? | `QUANTIZATION_01` | `FALLBACK_01` | `fallback` | LLM yönlendirici yanıt veremedi; güvenli fallback döndürüldü. |

## 4. Yanlış Eşleşen Sorular (Sadece Anahtar Kelime Baseline)

| ID | Kategori | Soru | Beklenen | Seçilen | Katman |
|---|---|---|---|---|---|
| Q15 | indirect | Modelin gerçekte var olmayan bilgileri uydurarak söylemesine ne denir? | `HALLUCINATION_01` | `FALLBACK_01` | `fallback` |
| Q16 | indirect | Büyük modelleri küçük donanıma sığdırmak için kullanılan sıkıştırma tekniği nedir? | `QUANTIZATION_01` | `FALLBACK_01` | `fallback` |
| Q17 | indirect | Büyük ve pahalı bir öğretici modelin bilgisini daha küçük bir modele aktarma yöntemine ne ad verilir? | `DISTILLATION_01` | `FALLBACK_01` | `fallback` |
| Q18 | indirect | Modelin bir sonraki kelimeyi seçerken daha rastgele ya da daha tutarlı davranmasını ayarlayan parametre hangisidir? | `TEMPERATURE_01` | `FALLBACK_01` | `fallback` |
| Q19 | indirect | Metnin yanında görsel ve sesi de aynı anda işleyebilen modeller nasıl adlandırılır? | `MULTIMODAL_01` | `FALLBACK_01` | `fallback` |
