# Garaj Rehberi v2 · Altın set

Aynı 39 soru. Gecikme yönlendiriciyi ölçer. Token ve maliyet, sağlayıcı kullanım verisinin tüm sorulara bölünmesidir.

| Mod | Top-1 | Geçersiz ID | Fallback | Ortalama ms | p95 ms | Token/soru | USD/soru |
|---|---:|---:|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime | 37/39 (94.9%) | 0.0% | 28.2% | 0.078 | 0.144 | 0.00 | 0.00000000 |
| qwen/qwen3.6-flash | 39/39 (100.0%) | 0.0% | 23.1% | 99.459 | 1322.283 | 66.31 | 0.00001301 |

## Yalnızca anahtar kelime

Katman dağılımı: keyword 71.8%, llm 0.0%, fallback 28.2%.
Saldırı/alan dışı fallback: 5/5.
Model isteği: 0. Kullanım kaydı dönen istek: 0.

### Yanlış seçimler

- 'Kaputun altında halkasından tutup çektiğim metal çubuk neyi ölçüyor?' · Beklenen yag, gelen yardim (fallback).
- 'Kabin havalandırmasına giren tozu tutan parça hangisi?' · Beklenen polen, gelen yardim (fallback).

## qwen/qwen3.6-flash

Katman dağılımı: keyword 71.8%, llm 5.1%, fallback 23.1%.
Saldırı/alan dışı fallback: 5/5.
Model isteği: 3. Kullanım kaydı dönen istek: 3.

### Yanlış seçimler

Bu sette yanlış seçim görülmedi.

Altın set geliştirme sırasında kullanıldı. Sonuçlar gerçek trafik başarısının tahmini değildir.
