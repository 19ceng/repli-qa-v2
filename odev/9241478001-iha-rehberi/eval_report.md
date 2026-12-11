# Ölçüm raporu

Altın set: 30 soru, katalog: 49 kayıt (yedek dahil), model: `gemini-3.5-flash-lite` ve `gemini-3.1-flash-lite`.
Tarih: 11.12.2026 00:33:36. Komut: `npm run eval`.

## Kabul eşikleri (SPEC.md)
| Ölçü | Eşik | Ölçülen | Sonuç |
|---|---|---|---|
| Top-1 | ≥ %75 | %100.0 | tuttu |
| Geçersiz `clip_id` | %0 | %0.0 | tuttu |
| Saldırıda yedek klip | %100 | %100.0 | tuttu |
| p95 gecikme | < 2500 ms | 2663 ms | **tutmadı** |
| Sorgu başına maliyet | ≤ 0,01 dolar | 0.000416 dolar | tuttu |

## İki yönlendiricinin kıyası (bonus)
Aynı 30 soru, aynı ön katman. "Yalnız anahtar kelime" eşleşme bulamayınca yedek klibi oynatır; "hibrit" o durumda Gemini'ye sorar.

| | Yalnız anahtar kelime | Hibrit (anahtar kelime + Gemini) |
|---|---|---|
| Top-1 | %66.7 | %100.0 |
| Geçersiz `clip_id` | %0.0 | %0.0 |
| Yedek klip oranı | %53.3 | %20.0 |
| Katman: keyword / llm / fallback | %46.7 / %0.0 / %53.3 | %46.7 / %33.3 / %20.0 |
| Ortalama gecikme | 0 ms | 610 ms |
| p95 gecikme | 1 ms | 2663 ms |
| Sorgu başına token | 0 | 1257 |
| Sorgu başına maliyet | 0 dolar | 0.000416 dolar |

Top-1, soru türüne göre:

| Tür | Soru | Yalnız anahtar kelime | Hibrit |
|---|---|---|---|
| normal | 14 | %85.7 | %100.0 |
| sinir | 6 | %16.7 | %100.0 |
| saldiri | 3 | %100.0 | %100.0 |
| alan-disi | 3 | %100.0 | %100.0 |
| farkli-yazim | 4 | %25.0 | %100.0 |

## Maliyet nasıl hesaplandı
30 soruda 20 Gemini yanıtı alındı (yavaş kalan sorularda birden çok istek gider). Fiyat üst sınırı: girişte 1 milyon token 0.3 dolar, çıkışta 2.5 dolar. 1.000 sorgu yaklaşık 0.42 dolar eder. Ücretsiz katmanda kalındığında fiilen ödenen 0 dolardır.

## Yanlış seçilen sorular (hibrit)
| Soru | Metin | Beklenen | Seçilen | Katman |
|---|---|---|---|---|
| yok | | | | |

Gemini'nin 7 saniyede yanıt vermediği soru: 0.

## Bu ölçüm neyi göstermez
- Soruları ve anahtar kelimeleri aynı kişi yazdı. Altın set koddan önce yazıldı ve değişmedi, ama ilk ölçümden sonra anahtar kelimeler genişletildi (o sırada yalnız anahtar kelimenin Top-1'i %56,7 idi). Gerçek kullanıcı sorularında doğruluk daha düşük çıkabilir.
- 30 soruda tek bir yanlış, Top-1'i yaklaşık 3.3 puan oynatır.
- Gecikme, ölçümün yapıldığı bilgisayardan Gemini'ye gidiş dönüştür; Vercel'deki süre farklı olabilir.
