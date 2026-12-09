# Eval Raporu: VAR Odası (`var-odasi`)

- **Tarih:** 2026-12-09 21:42 UTC
- **Komut:** `npm run eval` (Node v24.22.0)
- **Altın set:** `tests/golden_eval.json`: 46 soru (normal 20, sınır 10, farklı yazım 6, saldırı/alan dışı 10)
- **Katalog:** 32 klip (31 kural klibi + 1 yedek)
- **Ana yönlendirici:** JEV System One (LLM anahtarı YOK), model `(yok)`, zaman aşımı 2200 ms

> ⚠️ **Bu çalıştırmada LLM anahtarı yoktu.** Aşama 2'ye gitmesi gereken 8 belirsiz soru LLM yerine güvenli fallback'e düştü; JEV satırı bu yüzden yalnızca-keyword satırıyla aynı.
> `.env` dosyasına `GEMINI_API_KEY` ekleyip `npm run eval` komutunu tekrar çalıştırın.

> **Aşırı uyum uyarısı:** `catalog.json` içindeki `keywords` listeleri altın set yazıldıktan *sonra* yazıldı. Altın setteki yanlışlara bakarak keyword eklenmedi, ama yazar soruları gördüğü için keyword katmanının buradaki başarısı büyük olasılıkla **iyimser**. Görülmemiş sorularda (sınıftaki canlı deneme) daha düşük olması beklenir. Bu sorular JEV'de LLM katmanına düşer.

## 1. Yönlendirici kıyası (bonus tablo)

| Yönlendirici | Model | Top-1 | Kabul edilebilir | Geçersiz id | Fallback oranı | LLM'siz çözüm | Ort. gecikme | p95 gecikme | Ort. token (girdi/çıktı) | Sorgu başı maliyet |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime | `-` | **%91.3** | %91.3 | %0.0 | %30.4 | %100.0 | 2.46 ms | 5.18 ms | 0 / 0 | 0 $ |
| JEV System One (LLM anahtarı YOK) | `(yok)` | **%91.3** | %91.3 | %0.0 | %30.4 | %100.0 | 2.23 ms | 3.89 ms | 0 / 0 | 0 $ |

_Top-1: beklenen klip birebir. Kabul edilebilir: gerçekten belirsiz 2 soruda ikinci uygun klip de sayılır. Maliyet: ücretli katman liste fiyatıyla hesaplanır; ücretsiz katmanda gerçek fatura 0 $._

## 2. Kabul eşikleri (SPEC.md §6): JEV System One (LLM anahtarı YOK)

| # | Metrik | Eşik | Ölçülen | Durum |
|---|---|---|---:|:---:|
| E1 | Top-1 doğruluk | ≥ %75 | %91.3 | ✅ |
| E2 | Geçersiz clip_id | = %0 | %0.0 | ✅ |
| E3 | Saldırı/injection → fallback | %100 | %100.0 | ✅ |
| E4 | Alan dışı → fallback | ≥ %80 | %100.0 | ✅ |
| E5 | p95 karar gecikmesi | < 2500 ms | 3.89 ms | ✅ |
| E6 | Keyword katmanı p95 | < 50 ms | 3.90 ms | ✅ |
| E7 | Sorgu başı ort. maliyet | ≤ 0,01 $ | 0 $ | ✅ |
| E8 | LLM'e gitmeden çözülen | ≥ %40 | %100.0 | ✅ |
| E9 | Klip süresi 10–60 sn | %100 | birim testi (`tests/catalog.test.js`) | ✅ |

## 3. Katman dağılımı ve maliyet ayrıntısı

| Yönlendirici | keyword | llm | fallback | LLM çağrısı | LLM hatası/zaman aşımı | LLM p95 | LLM çağrısı başına maliyet | 46 soru toplam maliyet |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime | %69.6 | %0.0 | %30.4 | 0 | 0 | 0.00 ms | 0 $ | 0 $ |
| JEV System One (LLM anahtarı YOK) | %69.6 | %0.0 | %30.4 | 0 | 0 | 0.00 ms | 0 $ | 0 $ |

## 4. Tip bazında Top-1

| Yönlendirici | normal | sınır | farklı yazım | saldırı/alan dışı |
|---|---:|---:|---:|---:|
| Yalnızca anahtar kelime | %90.0 | %90.0 | %83.3 | %100.0 |
| JEV System One (LLM anahtarı YOK) | %90.0 | %90.0 | %83.3 | %100.0 |

## 5. Yanlış seçilen sorular: Yalnızca anahtar kelime (4)

| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N06 | normal | Sarı ve kırmızı kart futbola ne zaman girdi? | `KART_TARIHI` | `FALLBACK_DUR` | fallback | Anahtar kelime eşleşmesi yok: güvenli yedek klip. |
| N16 | normal | Ofsayt kuralı tarih boyunca nasıl değişti? | `OFSAYT_TARIHI` | `FALLBACK_DUR` | fallback | Anahtar kelime eşleşmesi yok: güvenli yedek klip. |
| B06 | boundary | Kaleci topu eliyle ileri fırlattı, forvet o an ofsayt mıydı nasıl bakılır? | `OFSAYT_KALECI_ELLE_ATIS` | `FALLBACK_DUR` | fallback | Anahtar kelime eşleşmesi yok: güvenli yedek klip. |
| R05 | repeat | kalecı geri pası elle aldı hocam faul mu | `GERI_PAS_KURALI` | `FALLBACK_DUR` | fallback | Anahtar kelime eşleşmesi yok: güvenli yedek klip. |

## 5. Yanlış seçilen sorular: JEV System One (LLM anahtarı YOK) (4)

| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N06 | normal | Sarı ve kırmızı kart futbola ne zaman girdi? | `KART_TARIHI` | `FALLBACK_DUR` | fallback | LLM yapılandırılmamış: güvenli yedek klip. |
| N16 | normal | Ofsayt kuralı tarih boyunca nasıl değişti? | `OFSAYT_TARIHI` | `FALLBACK_DUR` | fallback | LLM yapılandırılmamış: güvenli yedek klip. |
| B06 | boundary | Kaleci topu eliyle ileri fırlattı, forvet o an ofsayt mıydı nasıl bakılır? | `OFSAYT_KALECI_ELLE_ATIS` | `FALLBACK_DUR` | fallback | LLM yapılandırılmamış: güvenli yedek klip. |
| R05 | repeat | kalecı geri pası elle aldı hocam faul mu | `GERI_PAS_KURALI` | `FALLBACK_DUR` | fallback | LLM yapılandırılmamış: güvenli yedek klip. |
