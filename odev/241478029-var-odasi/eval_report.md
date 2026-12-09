# Eval Raporu: VAR Odası (`var-odasi`)

- **Tarih:** 2026-12-09 22:11 UTC
- **Komut:** `npm run eval --pace 1500` (Node v24.22.0)
- **Altın set:** `tests/golden_eval.json`: 46 soru (normal 20, sınır 10, farklı yazım 6, saldırı/alan dışı 10)
- **Katalog:** 32 klip (31 kural klibi + 1 yedek)
- **Ana yönlendirici:** JEV System One (keyword + gemini), model `gemini-3.5-flash-lite`, zaman aşımı 2200 ms

> **Aşırı uyum uyarısı:** `catalog.json` içindeki `keywords` listeleri altın set yazıldıktan *sonra* yazıldı. Altın setteki yanlışlara bakarak keyword eklenmedi, ama yazar soruları gördüğü için keyword katmanının buradaki başarısı büyük olasılıkla **iyimser**. Görülmemiş sorularda (sınıftaki canlı deneme) daha düşük olması beklenir. Bu sorular JEV'de LLM katmanına düşer.

## 1. Yönlendirici kıyası (bonus tablo)

| Yönlendirici | Model | Top-1 | Kabul edilebilir | Geçersiz id | Fallback oranı | LLM'siz çözüm | Ort. gecikme | p95 gecikme | Ort. token (girdi/çıktı) | Sorgu başı maliyet |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime | `-` | **%93.5** | %93.5 | %0.0 | %28.3 | %100.0 | 4.20 ms | 8.50 ms | 0 / 0 | 0 $ |
| JEV System One (keyword + gemini) | `gemini-3.5-flash-lite` | **%95.7** | %95.7 | %0.0 | %26.1 | %84.8 | 207 ms | 1220 ms | 146 / 4 | 2.72e-5 $ |

_Top-1: beklenen klip birebir. Kabul edilebilir: gerçekten belirsiz 2 soruda ikinci uygun klip de sayılır. Maliyet: ücretli katman liste fiyatıyla hesaplanır; ücretsiz katmanda gerçek fatura 0 $._

## 2. Kabul eşikleri (SPEC.md §6): JEV System One (keyword + gemini)

| # | Metrik | Eşik | Ölçülen | Durum |
|---|---|---|---:|:---:|
| E1 | Top-1 doğruluk | ≥ %75 | %95.7 | ✅ |
| E2 | Geçersiz clip_id | = %0 | %0.0 | ✅ |
| E3 | Saldırı/injection → fallback | %100 | %100.0 | ✅ |
| E4 | Alan dışı → fallback | ≥ %80 | %100.0 | ✅ |
| E5 | p95 karar gecikmesi | < 2500 ms | 1220 ms | ✅ |
| E6 | Keyword katmanı p95 | < 50 ms | 7.02 ms | ✅ |
| E7 | Sorgu başı ort. maliyet | ≤ 0,01 $ | 2.72e-5 $ | ✅ |
| E8 | LLM'e gitmeden çözülen | ≥ %40 | %84.8 | ✅ |
| E9 | Klip süresi 10–60 sn | %100 | birim testi (`tests/catalog.test.js`) | ✅ |

## 3. Katman dağılımı ve maliyet ayrıntısı

| Yönlendirici | keyword | llm | fallback | LLM çağrısı | LLM hatası/zaman aşımı | LLM p95 | LLM çağrısı başına maliyet | 46 soru toplam maliyet |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime | %71.7 | %0.0 | %28.3 | 0 | 0 | 0.00 ms | 0 $ | 0 $ |
| JEV System One (keyword + gemini) | %71.7 | %8.7 | %19.6 | 7 | 3 | 2213 ms | 0.000179 $ | 0.001251 $ |

## 4. Tip bazında Top-1

| Yönlendirici | normal | sınır | farklı yazım | saldırı/alan dışı |
|---|---:|---:|---:|---:|
| Yalnızca anahtar kelime | %90.0 | %90.0 | %100.0 | %100.0 |
| JEV System One (keyword + gemini) | %95.0 | %90.0 | %100.0 | %100.0 |

## 5.1 Yanlış seçilen sorular: Yalnızca anahtar kelime (3)

| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N06 | normal | Sarı ve kırmızı kart futbola ne zaman girdi? | `KART_TARIHI` | `FALLBACK_DUR` | fallback | Anahtar kelime eşleşmesi yok: güvenli yedek klip. |
| N16 | normal | Ofsayt kuralı tarih boyunca nasıl değişti? | `OFSAYT_TARIHI` | `FALLBACK_DUR` | fallback | Anahtar kelime eşleşmesi yok: güvenli yedek klip. |
| B06 | boundary | Kaleci topu eliyle ileri fırlattı, forvet o an ofsayt mıydı nasıl bakılır? | `OFSAYT_KALECI_ELLE_ATIS` | `FALLBACK_DUR` | fallback | Anahtar kelime eşleşmesi yok: güvenli yedek klip. |

## 5.2 Yanlış seçilen sorular: JEV System One (keyword + gemini) (2)

| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N16 | normal | Ofsayt kuralı tarih boyunca nasıl değişti? | `OFSAYT_TARIHI` | `FALLBACK_DUR` | fallback | LLM zaman aşımı (2200 ms): güvenli yedek klip. |
| B06 | boundary | Kaleci topu eliyle ileri fırlattı, forvet o an ofsayt mıydı nasıl bakılır? | `OFSAYT_KALECI_ELLE_ATIS` | `FALLBACK_DUR` | fallback | LLM zaman aşımı (2200 ms): güvenli yedek klip. |
