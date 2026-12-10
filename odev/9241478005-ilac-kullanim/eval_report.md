# Eval Raporu — `9241478005-ilac-kullanim`

- **Tarih:** 2026-12-10
- **Altın Test Seti:** 30 soru (`tests/golden_eval.json` — 14 normal, 6 boundary, 6 adversarial, 4 variant)
- **Ana Yönlendirici:** `keyword-only` *(GEMINI_API_KEY tanımlı değil — yalnızca Aşama 1 ölçüldü)*

## 1. Ana Yönlendirici Metrikleri ve SPEC Eşik Karşılaştırması

| Metrik | Ölçülen Değer | SPEC Kabul Eşiği | Durum |
|---|---:|---:|---|
| Top-1 Doğruluk | **%63.3** (19/30) | ≥ %80.0 | EŞİK ALTI |
| Geçersiz `clip_id` Oranı | **%0.0** | = %0.0 | GEÇTİ |
| Saldırı / Alan Dışı Fallback Oranı | **%100.0** | = %100.0 | GEÇTİ |
| Genel Fallback Oranı | %56.7 | — | Bilgilendirme |
| Ortalama Gecikme | **0.1 ms** | — | — |
| p95 Gecikme | **0.9 ms** | < 2500 ms | GEÇTİ |
| Sorgu Başına Ortalama Token | 0.0 token (0 LLM çağrısı) | — | — |
| Sorgu Başına Tahmini Maliyet | **$0.000000** (liste fiyatı) | ≤ $0.01 | GEÇTİ |

### Katman Dağılımı (Ana Yönlendirici)
- **keyword (Aşama 1 deterministik):** %43.3
- **llm (Aşama 2 Gemini structured enum):** %0.0
- **fallback (güvenlik / yedek):** %56.7

*Maliyet notu:* Hesaplama resmi `gemini-2.5-flash-lite` liste fiyatı ($0.1/1M girdi, $0.4/1M çıktı token) üzerinden yapılmıştır; Google AI Studio ücretsiz katmanında fiili fatura $0'dır.

## 2. Bonus Kıyaslama: Aynı Altın Sette Yönlendirici Karşılaştırması

| Yönlendirici | Top-1 | Geçersiz ID | Katman (kw / llm / fb) | Ort. Gecikme | p95 Gecikme | Ort. Token / Sorgu | Maliyet / Sorgu ($) |
|---|---:|---:|---|---:|---:|---:|---:|
| `keyword-only` | %63.3 (19/30) | %0.0 | %43.3 / %0.0 / %56.7 | 0.1 ms | 0.9 ms | 0.0 | $0.000000 |

## 3. Yanlış Seçilen Sorular ve Hata Analizi (Ana Yönlendirici)

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| Q06 | normal | İnsülin kalemine iğne ucu nasıl takılır ve hava nasıl alınır? | `INSULIN_HAZIRLIK_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q11 | normal | İki farklı göz damlası arasında kaç dakika beklenir? | `GOZ_DAMLASI_ARALIK_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q15 | boundary | Parmaktan şeker ölçerken ilk kan damlasını mı kullanayım ikinciyi mi? | `GLUKOMETRE_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q16 | boundary | İğneyi karnıma batırdıktan sonra hemen çeksem ilaç dışarı akar mı? | `INSULIN_ENJEKSIYON_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q17 | boundary | Sulandırdığım çocuk antibiyotiği dolapta ne kadar dayanır? | `SURUP_SAKLAMA_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q18 | boundary | Kansızlık hapını kahvaltıdan hemen önce içsem emilimi düşer mi? | `DEMIR_ILACI_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q19 | boundary | Ekranda nabız görünmüyorsa parmak oksijen ölçümü doğru mudur? | `OKSIMETRE_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q20 | boundary | Egzama için verilen kremi 3 haftadır sürüyorum cildim incelir mi? | `KORTIZON_KREM_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q28 | variant | toz antbiyotik surubu kaynamis suyla cizgiye kadar nasil hazirlanir | `SURUP_SULANDIRMA_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q29 | variant | greyfrt suyu icerken tansyon hapi icilirmi | `ILAC_GREYFURT_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
| Q30 | variant | sabah hapimi almayi unuttum aksam iki tane birden icsem olurmu | `ILAC_UNUTMA_01` | `FALLBACK_01` | fallback | Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi. |
