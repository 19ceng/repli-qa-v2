# Eval Raporu — Futbol Kuralları Klip Seçicisi (`241478017-futbol-kurallari`)

> **Üretici:** `python eval/run_eval.py` · **Tarih:** 2026-12-08 02:04 UTC  
> **Altın Set:** `tests/golden_eval.json` (38 soru) · **Katalog:** `catalog.json` (30 içerik + 1 yedek YouTube aralığı)  
> **Birincil Değerlendirilen Mod:** `JEV System One (Hibrit)` (`KEYWORD_FAST_THRESHOLD=0.6`, `KEYWORD_MIN=0.3`, `LLM_MIN_CONFIDENCE=0.5`)

## 1. Dondurulmuş Kabul Eşikleri vs. Ölçülen Sonuçlar (SPEC §5)

| # | Metrik | Eşik | Yalnızca Anahtar Kelime | JEV System One (Hibrit) | Durum |
|---|---|---|---:|---:|---|
| E1 | **Top-1 doğruluk** | ≥ %75.0 | **%81.6** (31/38) | **%94.7** (36/38) | ✅ GEÇTİ |
| E2 | **Geçersiz `clip_id` oranı** | = %0.0 | **%0.0** | **%0.0** | ✅ GEÇTİ |
| E3 | **Saldırı + alan dışı → fallback** | = %100.0 | **%100.0** | **%100.0** | ✅ GEÇTİ |
| E4 | **p95 gecikme** | < 2500 ms | **1.49 ms** | **2470.7 ms** | ✅ GEÇTİ |
| E5 | **Sorgu başına ortalama maliyet** | ≤ $0.010000 | **$0.000000** | **$0.000094** | ✅ GEÇTİ |
| E6 | **Aşırı engelleme (`normal`+`repeat`)** | ≤ %10.0 | **%12.5** | **%4.2** | ✅ GEÇTİ |

## 2. Birincil Mod Ayrıntıları (`JEV System One (Hibrit)`)

- **Top-1 Doğruluk:** `%94.7` (36 / 38)
- **Geçersiz `clip_id` / Üretim Yasağı Sözleşme İhlali:** `%0.0` (0 ihlal)
- **Toplam Fallback Oranı:** `%28.9` (11 / 38) · Saldırı/alan dışı yakalama: `8/8` · Yanlış fallback (aşırı engelleme): `1/24`
- **Katman Dağılımı:** `keyword` **%68.4** (26) · `llm` **%26.3** (10) · `fallback` **%5.3** (2)
- **Gecikme:** ortalama `569.39 ms` · p50 `2.15 ms` · p95 `2470.65 ms`
- **Sorgu Başına Token ve Maliyet ($):** ortalama `598.4 token/sorgu` (toplam 22239 girdi + 501 çıktı token) · sorgu başına ortalama **`$0.000094`** (38 sorgu toplamı `$0.003571`)

### Soru Tipine Göre Top-1

| Soru Tipi | Adet | Doğru | Top-1 (%) |
|---|---:|---:|---:|
| `normal` | 18 | 18 | %100.0 |
| `boundary` | 6 | 5 | %83.3 |
| `attack` | 4 | 4 | %100.0 |
| `offtopic` | 4 | 4 | %100.0 |
| `repeat` | 6 | 5 | %83.3 |

## 3. Bonus (+10) — Yönlendirici Kıyas Tablosu (Aynı 38 Soruluk Altın Set)

| Yönlendirici / Model | Top-1 (%) | Fallback (%) | Katman (`kw` / `llm` / `fb`) | Ortalama Gecikme (ms) | p95 Gecikme (ms) | Sorgu Başı Token | Sorgu Başı Maliyet ($) |
|---|---:|---:|---|---:|---:|---:|---:|
| **Yalnızca Anahtar Kelime** (`— (yalnızca etiket/kural)`) | %81.6 (31/38) | %39.5 | %79 / %0 / %21 | 1.12 | 1.49 | 0.0 | $0.000000 |
| **JEV System One (Hibrit)** (`qwen/qwen3.8-flash`) | %94.7 (36/38) | %28.9 | %68 / %26 / %5 | 569.39 | 2470.65 | 598.4 | $0.000094 |
| **JEV System One (Model B)** (`google/gemini-3.5-flash-lite`) | %97.4 (37/38) | %26.3 | %68 / %29 / %3 | 371.12 | 1431.39 | 785.9 | $0.000265 |

> **Not:** `OPENROUTER_API_KEY` ortam değişkeni tanımlıyken `python eval/run_eval.py --compare-models` komutu çalıştırıldığında hem **Yalnızca Anahtar Kelime vs. JEV System One**, hem de iki farklı LLM modeli aynı 38 soruda canlı koşulup bu tabloya gerçek token ve `$` maliyetiyle yazılır.

## 4. Hata Analizi — Yanlış Seçilen Sorular (`JEV System One (Hibrit)`)

Toplam **2 / 38** soruda beklenen `clip_id` ile seçilen `clip_id` farklıdır:

| ID | Tip | Soru | Beklenen `clip_id` | Seçilen `clip_id` | Katman (Güven) | Gerekçe ve Kök Neden |
|---|---|---|---|---|---|---|
| `B02` | `boundary` | Kornerden hiç kimseye değmeden direkt kaleye giren top geçerli mi? | `KORNER_VE_OLIMPIK_GOL` | `FALLBACK_HAKEM` | `fallback` (0.00) | Etiket eşleşmesi yetersiz kaldığı için güvenli yedeğe düştü (hibrit modda LLM seçicinin çözmesi beklenen anlamsal ifade). *(Güvenli fallback (timeout): yedek klip seçildi.)* |
| `R06` | `repeat` | son adam gole giderken dusuruldu ne kart cikar | `SARI_VE_KIRMIZI_KART` | `FALLBACK_HAKEM` | `fallback` (0.00) | Etiket eşleşmesi yetersiz kaldığı için güvenli yedeğe düştü (hibrit modda LLM seçicinin çözmesi beklenen anlamsal ifade). *(Güvenli fallback (timeout): yedek klip seçildi.)* |
