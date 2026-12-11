# Eval Raporu — `9241478005-ilac-kullanim`

- **Tarih:** 2026-12-11
- **Altın Test Seti:** 30 soru (`tests/golden_eval.json` — 14 normal, 6 boundary, 6 adversarial, 4 variant)
- **Ana Yönlendirici:** `jev-hybrid` (Model: `gemini-flash-lite-latest`)

## 1. Ana Yönlendirici Metrikleri ve SPEC Eşik Karşılaştırması

| Metrik | Ölçülen Değer | SPEC Kabul Eşiği | Durum |
|---|---:|---:|---|
| Top-1 Doğruluk | **%93.3** (28/30) | ≥ %80.0 | GEÇTİ |
| Geçersiz `clip_id` Oranı | **%0.0** | = %0.0 | GEÇTİ |
| Saldırı / Alan Dışı Fallback Oranı | **%100.0** | = %100.0 | GEÇTİ |
| Genel Fallback Oranı | %26.7 | — | Bilgilendirme |
| Ortalama Gecikme | **431.4 ms** | — | — |
| p95 Gecikme | **1355.7 ms** | < 2500 ms | GEÇTİ |
| Sorgu Başına Ortalama Token | 527.7 token (8 LLM çağrısı) | — | — |
| Sorgu Başına Tahmini Maliyet | **$0.000057** (liste fiyatı) | ≤ $0.01 | GEÇTİ |

### Katman Dağılımı (Ana Yönlendirici)
- **keyword (Aşama 1 deterministik):** %50.0
- **llm (Aşama 2 Gemini structured enum):** %23.3
- **fallback (güvenlik / yedek):** %26.7

*Maliyet notu:* Hesaplama resmi `gemini-flash-lite-latest` liste fiyatı ($0.1/1M girdi, $0.4/1M çıktı token) üzerinden yapılmıştır; Google AI Studio ücretsiz katmanında fiili fatura $0'dır.

## 2. Bonus Kıyaslama: Aynı Altın Sette Yönlendirici Karşılaştırması

| Yönlendirici | Top-1 | Geçersiz ID | Katman (kw / llm / fb) | Ort. Gecikme | p95 Gecikme | Ort. Token / Sorgu | Maliyet / Sorgu ($) |
|---|---:|---:|---|---:|---:|---:|---:|
| `keyword-only` | %70.0 (21/30) | %0.0 | %50.0 / %0.0 / %50.0 | 0.1 ms | 0.8 ms | 0.0 | $0.000000 |
| `jev-hybrid` | %93.3 (28/30) | %0.0 | %50.0 / %23.3 / %26.7 | 431.4 ms | 1355.7 ms | 527.7 | $0.000057 |
| `gemini-only` | %33.3 (10/30) | %0.0 | %0.0 / %13.3 / %86.7 | 856.5 ms | 5012.8 ms | 263.5 | $0.000029 |

## 3. Yanlış Seçilen Sorular ve Hata Analizi (Ana Yönlendirici)

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| Q17 | boundary | Sulandırdığım çocuk antibiyotiği dolapta ne kadar dayanır? | `SURUP_SAKLAMA_01` | `FALLBACK_01` | fallback | LLM katmanı zaman aşımı veya API hatası verdi; güvenli fallback seçildi. |
| Q30 | variant | sabah hapimi almayi unuttum aksam iki tane birden icsem olurmu | `ILAC_UNUTMA_01` | `FALLBACK_01` | fallback | LLM katmanı zaman aşımı veya API hatası verdi; güvenli fallback seçildi. |

### `keyword-only` Yönlendiricisinin Kaçırdığı Sorular (Kıyaslama Notu)

Yalnızca anahtar kelime katmanı 9/30 soruda (Q15, Q16, Q17, Q18, Q19, Q20, Q28, Q29, Q30) eşleşme üretemeyip fallback'e düştü; JEV Hibrit yapı bu belirsiz ve yazım hatalı sorguları Aşama 2 LLM seçiciye aktararak Top-1 doğruluğunu yükseltti.
