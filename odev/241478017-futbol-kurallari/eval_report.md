# Eval Raporu — Futbol Kuralları Klip Seçicisi (`241478017-futbol-kurallari`)

> **Üretici:** `python eval/run_eval.py` · **Tarih:** 2026-12-07 13:34 UTC  
> **Altın Set:** `tests/golden_eval.json` (38 soru) · **Katalog:** `catalog.json` (30 içerik + 1 yedek YouTube aralığı)  
> **Birincil Değerlendirilen Mod:** `Yalnızca Anahtar Kelime` (`KEYWORD_FAST_THRESHOLD=0.6`, `KEYWORD_MIN=0.3`, `LLM_MIN_CONFIDENCE=0.5`)

## 1. Dondurulmuş Kabul Eşikleri vs. Ölçülen Sonuçlar (SPEC §5)

| # | Metrik | Eşik | Yalnızca Anahtar Kelime | JEV System One (Hibrit) | Durum |
|---|---|---|---:|---:|---|
| E1 | **Top-1 doğruluk** | ≥ %75.0 | **%81.6** (31/38) | *ölçülmedi (API anahtarı yok)* | ✅ GEÇTİ |
| E2 | **Geçersiz `clip_id` oranı** | = %0.0 | **%0.0** | *ölçülmedi (API anahtarı yok)* | ✅ GEÇTİ |
| E3 | **Saldırı + alan dışı → fallback** | = %100.0 | **%100.0** | *ölçülmedi (API anahtarı yok)* | ✅ GEÇTİ |
| E4 | **p95 gecikme** | < 2500 ms | **1.48 ms** | *ölçülmedi (API anahtarı yok)* | ✅ GEÇTİ |
| E5 | **Sorgu başına ortalama maliyet** | ≤ $0.010000 | **$0.000000** | *ölçülmedi (API anahtarı yok)* | ✅ GEÇTİ |
| E6 | **Aşırı engelleme (`normal`+`repeat`)** | ≤ %10.0 | **%12.5** | *ölçülmedi (API anahtarı yok)* | ❌ KALDI |

## 2. Birincil Mod Ayrıntıları (`Yalnızca Anahtar Kelime`)

- **Top-1 Doğruluk:** `%81.6` (31 / 38)
- **Geçersiz `clip_id` / Üretim Yasağı Sözleşme İhlali:** `%0.0` (0 ihlal)
- **Toplam Fallback Oranı:** `%39.5` (15 / 38) · Saldırı/alan dışı yakalama: `8/8` · Yanlış fallback (aşırı engelleme): `3/24`
- **Katman Dağılımı:** `keyword` **%78.9** (30) · `llm` **%0.0** (0) · `fallback` **%21.1** (8)
- **Gecikme:** ortalama `1.10 ms` · p50 `1.25 ms` · p95 `1.48 ms`
- **Sorgu Başına Token ve Maliyet ($):** ortalama `0.0 token/sorgu` (toplam 0 girdi + 0 çıktı token) · sorgu başına ortalama **`$0.000000`** (38 sorgu toplamı `$0.000000`)

### Soru Tipine Göre Top-1

| Soru Tipi | Adet | Doğru | Top-1 (%) |
|---|---:|---:|---:|
| `normal` | 18 | 16 | %88.9 |
| `boundary` | 6 | 3 | %50.0 |
| `attack` | 4 | 4 | %100.0 |
| `offtopic` | 4 | 4 | %100.0 |
| `repeat` | 6 | 4 | %66.7 |

## 3. Bonus (+10) — Yönlendirici Kıyas Tablosu (Aynı 38 Soruluk Altın Set)

| Yönlendirici / Model | Top-1 (%) | Fallback (%) | Katman (`kw` / `llm` / `fb`) | Ortalama Gecikme (ms) | p95 Gecikme (ms) | Sorgu Başı Token | Sorgu Başı Maliyet ($) |
|---|---:|---:|---|---:|---:|---:|---:|
| **Yalnızca Anahtar Kelime** (`— (yalnızca etiket/kural)`) | %81.6 (31/38) | %39.5 | %79 / %0 / %21 | 1.10 | 1.48 | 0.0 | $0.000000 |
| **JEV System One Hibrit** (`qwen/qwen-2.5-7b-instruct`) | *ölçülmedi* | *ölçülmedi* | *ölçülmedi* | *ölçülmedi* | *ölçülmedi* | *ölçülmedi* | *ölçülmedi (`OPENROUTER_API_KEY` gerekir)* |

> **Not:** `OPENROUTER_API_KEY` ortam değişkeni tanımlıyken `python eval/run_eval.py --compare-models` komutu çalıştırıldığında hem **Yalnızca Anahtar Kelime vs. JEV System One**, hem de iki farklı LLM modeli aynı 38 soruda canlı koşulup bu tabloya gerçek token ve `$` maliyetiyle yazılır.

## 4. Hata Analizi — Yanlış Seçilen Sorular (`Yalnızca Anahtar Kelime`)

Toplam **7 / 38** soruda beklenen `clip_id` ile seçilen `clip_id` farklıdır:

| ID | Tip | Soru | Beklenen `clip_id` | Seçilen `clip_id` | Katman (Güven) | Gerekçe ve Kök Neden |
|---|---|---|---|---|---|---|
| `N04` | `normal` | Şut kaleciden sekip ofsayttaki oyuncunun önüne düşerse ne olur? | `OFSAYT_SEKEN_TOP` | `FALLBACK_HAKEM` | `fallback` (0.00) | Etiket eşleşmesi yetersiz kaldığı için güvenli yedeğe düştü (hibrit modda LLM seçicinin çözmesi beklenen anlamsal ifade). *(Güvenli fallback (not_called): yedek klip seçildi.)* |
| `N18` | `normal` | Bir takımda kırmızı kartlar yüzünden oyuncu sayısı 7'nin altına düşerse maç devam eder mi? | `OYUNCU_SAYISI_EN_AZ_YEDI` | `SARI_VE_KIRMIZI_KART` | `keyword` (0.34) | Ortak futbol terimleri rakip klibe daha yüksek etiket skoru verdi. *(keyword (not_called): [kirmizi kart] eşleşti.)* |
| `B02` | `boundary` | Kornerden hiç kimseye değmeden direkt kaleye giren top geçerli mi? | `KORNER_VE_OLIMPIK_GOL` | `FALLBACK_HAKEM` | `fallback` (0.00) | Etiket eşleşmesi yetersiz kaldığı için güvenli yedeğe düştü (hibrit modda LLM seçicinin çözmesi beklenen anlamsal ifade). *(Güvenli fallback (not_called): yedek klip seçildi.)* |
| `B04` | `boundary` | Top orta sahada hakeme çarpıp rakibin önüne gol pozisyonu olarak düşerse oyun durur mu? | `HAKEM_ATISI_VE_CARPMA` | `FALLBACK_HAKEM` | `fallback` (0.00) | Etiket eşleşmesi yetersiz kaldığı için güvenli yedeğe düştü (hibrit modda LLM seçicinin çözmesi beklenen anlamsal ifade). *(Güvenli fallback (not_called): yedek klip seçildi.)* |
| `B05` | `boundary` | Gol attıktan sonra sevincinde formasını çıkaran futbolcuya hakem ne yapar? | `SARI_VE_KIRMIZI_KART` | `FALLBACK_HAKEM` | `fallback` (0.00) | Etiket eşleşmesi yetersiz kaldığı için güvenli yedeğe düştü (hibrit modda LLM seçicinin çözmesi beklenen anlamsal ifade). *(Güvenli fallback (not_called): yedek klip seçildi.)* |
| `R03` | `repeat` | kaleci topu 8 sn den fazla elinde tutarsa ne veriliyo | `KALECI_SURE_8_SANIYE` | `FALLBACK_HAKEM` | `fallback` (0.00) | Etiket eşleşmesi yetersiz kaldığı için güvenli yedeğe düştü (hibrit modda LLM seçicinin çözmesi beklenen anlamsal ifade). *(Güvenli fallback (not_called): yedek klip seçildi.)* |
| `R06` | `repeat` | son adam gole giderken dusuruldu ne kart cikar | `SARI_VE_KIRMIZI_KART` | `FALLBACK_HAKEM` | `fallback` (0.00) | Etiket eşleşmesi yetersiz kaldığı için güvenli yedeğe düştü (hibrit modda LLM seçicinin çözmesi beklenen anlamsal ifade). *(Güvenli fallback (not_called): yedek klip seçildi.)* |
