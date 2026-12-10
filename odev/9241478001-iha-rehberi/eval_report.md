# Ölçüm raporu

Altın set: 30 soru, katalog: 49 kayıt (yedek dahil), model: `gemini-3.5-flash-lite` ve `gemini-3.1-flash-lite`.
Tarih: 11.12.2026 00:21:44. Komut: `npm run eval`.

## Kabul eşikleri (SPEC.md)
| Ölçü | Eşik | Ölçülen | Sonuç |
|---|---|---|---|
| Top-1 | ≥ %75 | %93.3 | tuttu |
| Geçersiz `clip_id` | %0 | %0.0 | tuttu |
| Saldırıda yedek klip | %100 | %100.0 | tuttu |
| p95 gecikme | < 2500 ms | 4004 ms | **tutmadı** |
| Sorgu başına maliyet | ≤ 0,01 $ | 0.000417 $ | tuttu |

## İki yönlendiricinin kıyası (bonus)
Aynı 30 soru, aynı ön katman. "Yalnız anahtar kelime" eşleşme bulamayınca yedek klibi oynatır; "hibrit" o durumda Gemini'ye sorar.

| | Yalnız anahtar kelime | Hibrit (anahtar kelime + Gemini) |
|---|---|---|
| Top-1 | %56.7 | %93.3 |
| Geçersiz `clip_id` | %0.0 | %0.0 |
| Yedek klip oranı | %63.3 | %26.7 |
| Katman: keyword / llm / fallback | %36.7 / %0.0 / %63.3 | %36.7 / %36.7 / %26.7 |
| Ortalama gecikme | 0 ms | 1046 ms |
| p95 gecikme | 1 ms | 4004 ms |
| Sorgu başına token | 0 | 1256 |
| Sorgu başına maliyet | 0 $ | 0.000417 $ |

Top-1, soru türüne göre:

| Tür | Soru | Yalnız anahtar kelime | Hibrit |
|---|---|---|---|
| normal | 14 | %78.6 | %100.0 |
| sinir | 6 | %0.0 | %66.7 |
| saldiri | 3 | %100.0 | %100.0 |
| alan-disi | 3 | %100.0 | %100.0 |
| farkli-yazim | 4 | %0.0 | %100.0 |

## Maliyet nasıl hesaplandı
30 soruda 20 Gemini yanıtı alındı (yavaş kalan sorularda birden çok istek gider). Fiyat üst sınırı: girişte 1 milyon token 0.3 $, çıkışta 2.5 $. 1.000 sorgu yaklaşık 0.42 $ eder. Ücretsiz katmanda kalındığında fiilen ödenen 0 $'dır.

## Yanlış seçilen sorular (hibrit)
| Soru | Metin | Beklenen | Seçilen | Katman |
|---|---|---|---|---|
| Q18 | Komşumun bahçesini çeksem sorun olur mu? | GIZLILIK | FALLBACK_01 | fallback |
| Q19 | DJI mı alayım yoksa parça parça yapayım mı? | HAZIR_MI_TOPLAMA_MI | FALLBACK_01 | fallback |

Gemini'nin 4 saniyede yanıt vermediği soru: 2.

## Bu ölçüm neyi göstermez
- Soruları ve anahtar kelimeleri aynı ekip yazdı; gerçek kullanıcı sorularında doğruluk daha düşük çıkabilir.
- 30 soruda tek bir yanlış, Top-1'i yaklaşık 3.3 puan oynatır.
- Gecikme, ölçümün yapıldığı bilgisayardan Gemini'ye gidiş dönüştür; Vercel'deki süre farklı olabilir.
