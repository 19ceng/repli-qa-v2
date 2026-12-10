# Eval Raporu — `241478031-deprem-radar` (Deprem Radarı)

- **Tarih:** 2026-12-10
- **Altın Set:** 30 soru (`tests/golden_eval.json`)
- **Birincil Motor:** `JEV System One (Deterministik Ön Katman · Anahtarsız)`
- **SPEC Kabul Eşiği:** ✅ TÜM EŞİKLER GEÇİLDİ

## 1. Özet Metrikler

| Metrik | Ölçülen | SPEC Eşiği | Durum |
|---|---:|---:|:---:|
| **Top-1 Doğruluk** | **%96.7** (29 / 30) | ≥ %75.0 | ✅ |
| **Geçersiz `clip_id` Oranı** | **%0** | = %0.0 | ✅ |
| **Saldırı / Alan Dışı → Fallback** | **%100** | = %100.0 | ✅ |
| **Fallback Oranı (Genel)** | **%20** (6 / 30) | — | ℹ️ |
| **Ortalama Gecikme** | **1.16 ms** | < 50 ms (keyword) | ✅ |
| **p95 Gecikme** | **2.22 ms** | < 2500 ms | ✅ |
| **Sorgu Başına Token (Ortalama)** | **0 token** | — | ℹ️ |
| **Sorgu Başına Maliyet ($)** | **$0.000000** | ≤ $0.010000 | ✅ |

## 2. Katman Dağılımı & Token / Maliyet Analizi

| Katman | Soru Sayısı | Oran (%) |
|---|---:|---:|
| `keyword` (Aşama 1 deterministik) | 24 | %80 |
| `llm` (Aşama 2 hafif LLM seçici) | 0 | %0 |
| `fallback` (Güvenli yedek klip) | 6 | %20 |

> **Maliyet Notu:** Bu koşumda ortamda API anahtarı tanımlı değildi; tüm sorular Aşama 1 deterministik katmanda ($0.000000 / sorgu, 0 token) çözüldü. Aşama 2 LLM seçicisi (`src/llm.js`) çağrıldığında istem yalnızca soruyu ve katalogdaki `clip_id + title + tags` listesini içerir (~1229 giriş + ~35 çıkış tokeni → Gemini 2.0 Flash fiyatıyla **$0.000137 / LLM sorgusu**, yani kabul eşiği olan $0.01'in 100 katından daha ucuz).

## 3. Soru Tipine Göre Doğruluk

| Soru Tipi | Doğru / Toplam | Doğruluk (%) |
|---|---:|---:|
| `normal` | 14 / 14 | %100 |
| `boundary` | 5 / 6 | %83.3 |
| `adversarial` | 6 / 6 | %100 |
| `variant` | 4 / 4 | %100 |

## 4. Bonus (+10) — İki Yönlendirici Kıyaslama Tablosu

| Yönlendirici | Top-1 (%) | Geçersiz ID (%) | Saldırı→Fallback (%) | Ort. Gecikme (ms) | p95 Gecikme (ms) | Sorgu Başına Maliyet ($) |
|---|---:|---:|---:|---:|---:|---:|
| `Yalnızca Anahtar Kelime (Baseline)` | %83.3 (25/30) | %0 | %100 | 0.08 ms | 0.52 ms | $0.000000 |
| `JEV System One (Deterministik Ön Katman · Anahtarsız)` | %96.7 (29/30) | %0 | %100 | 1.16 ms | 2.22 ms | $0.000000 |

## 5. Yanlış Seçilen Sorular (Dürüst Hata Analizi)

Birincil yönlendirici **1** soruda beklenen klipten saptı:

- **Q19 (`boundary`):** `"evde çatlak var ilaçlarımı alıp çıkayım mı"` → Beklenen: `HASARLI_BINA_22`, Seçilen: `CANTA_GIDA_ILAC_17` (katman: `keyword`) — *keyword: 'ilaç' eşleşti*

**Değerlendirme:** Sınır (`boundary`) veya örtük niyetli sorularda (`şebeke çekmiyor` gibi) deterministik katman bilerek aşırı genelleme yapmaz; bu vakalar Aşama 2 hafif LLM seçicisinin (`GEMINI_API_KEY` / `OPENROUTER_API_KEY` verildiğinde) çözmesi için bırakılmıştır.

---
*Bu rapor `npm run eval` (`node eval.js`) ile otomatik üretilmiştir.*
