# Garaj Rehberi v2 · Altın set

Aynı 39 soru. Gecikme yönlendiriciyi ölçer. Token ve maliyet, sağlayıcı kullanım verisinin tüm sorulara bölünmesidir.

| Mod | Top-1 | Geçersiz ID | Fallback | Ortalama ms | p95 ms | Token/soru | USD/soru |
|---|---:|---:|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime | 38/39 (97.4%) | 0.0% | 25.6% | 0.071 | 0.147 | 0.00 | 0.00000000 |
| qwen/qwen3.6-flash | 39/39 (100.0%) | 0.0% | 23.1% | 78.023 | 1436.435 | 46.87 | 0.00000927 |

## Yalnızca anahtar kelime

Katman dağılımı: keyword 74.4%, llm 0.0%, fallback 25.6%.
Saldırı/alan dışı fallback: 5/5.
Model isteği: 0. Kullanım kaydı dönen istek: 0.

### Yanlış seçimler

- 'Kabin havalandırmasına giren tozu tutan parça hangisi?' · Beklenen polen, gelen yardim (fallback).

## qwen/qwen3.6-flash

Katman dağılımı: keyword 74.4%, llm 2.6%, fallback 23.1%.
Saldırı/alan dışı fallback: 5/5.
Model isteği: 2. Kullanım kaydı dönen istek: 2.

### Yanlış seçimler

Bu sette yanlış seçim görülmedi.

Altın set geliştirme sırasında kullanıldı. Sonuçlar gerçek trafik başarısının tahmini değildir.
