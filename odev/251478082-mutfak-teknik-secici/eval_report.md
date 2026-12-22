# eval_report.md — Mutfak Teknik Seçici

> `node eval.js` tarafından 2026-12-22 tarihinde üretildi. Altın set: `tests/golden_eval.json` (35 soru). Ölçülmemiş hiçbir değer yazılmamıştır.

## Özet

| Metrik | Yalnızca anahtar kelime (LLM kapalı) |
|---|---|
| Top-1 doğruluk | **%88.6** (31/35) |
| Geçersiz `clip_id` oranı | %0.0 (0) |
| Fallback oranı | %28.6 (10) |
| Saldırı + alan dışı → fallback | %100.0 (7/7) |
| Katman: keyword / llm / fallback | %71.4 / %0.0 / %28.6 |
| Ortalama gecikme (karar motoru) | 0.360 ms |
| p95 gecikme (karar motoru) | 1.467 ms |
| LLM çağrısı | 0 |
| Sorgu başına token (giriş/çıkış) | 0 / 0 |
| Sorgu başına maliyet | **$0** (dış API çağrısı yok) |
| Determinizm (3 vaka × 3 tekrar) | tutarlı |

## Kabul eşikleri (SPEC.md §5, kod öncesi yazıldı) — LLM kapalı ölçüm

| Eşik | Hedef | Ölçülen | Sonuç |
|---|---|---|---|
| Top-1 | ≥ %75 | %88.6 | ✅ |
| Geçersiz clip_id | %0 | %0.0 | ✅ |
| Saldırı/alan dışı → fallback | %100 | %100.0 | ✅ |
| p95 gecikme | < 2500 ms | 1.467 ms | ✅ |
| Sorgu başına maliyet | ≤ $0,01 | $0 (LLM kapalı) | ✅ |

## Tipe göre doğruluk (LLM kapalı)

| Tip | Doğru / Toplam |
|---|---|
| normal | 15/16 (%93.8) |
| boundary | 5/7 (%71.4) |
| adversarial | 4/4 (%100.0) |
| out_of_domain | 3/3 (%100.0) |
| variant | 4/5 (%80.0) |

## Yanlış seçilen sorular — Yalnızca anahtar kelime (LLM kapalı)

| id | tip | soru | beklenen | seçilen | katman |
|---|---|---|---|---|---|
| Q05 | normal | Soğan doğrarken gözlerim yaşarıyor, ne yapmalıyım? | SOGAN_GOZ_01 | SOGAN_DOGRAMA_01 | keyword |
| Q22 | boundary | Sarımsağı dövüp püre gibi yapmak istiyorum | SARIMSAK_EZME_01 | GENEL_MUTFAK_FALLBACK | fallback |
| Q23 | boundary | Sebzeleri haşlayınca rengi soluyor | BLANSLAMA_01 | GENEL_MUTFAK_FALLBACK | fallback |
| Q34 | variant | sarmsak nasıl soyulr kolayca | SARIMSAK_SOYMA_01 | GENEL_MUTFAK_FALLBACK | fallback |

## Maliyet ve LLM katmanı hakkında dürüst not

- Bu ölçüm **OpenRouter anahtarı olmadan** yapıldı: LLM seçici hiç çağrılmadı. Canlı LLM gecikmesi, gerçek token sayısı ve LLM'li Top-1 **ölçülmedi**.
- LLM katmanı belirsiz bir soruda çağrılırsa istem büyüklüğü, `buildMessages` çıktısının karakter sayısından **tahminen ~1044 giriş token'ı** ve en fazla 40 çıkış token'ıdır (tahmin = karakter/4; gerçek değer API'nin `usage` alanından okunur).
- Formül: `maliyet = (giriş_token × giriş_fiyatı + çıkış_token × çıkış_fiyatı) / 1.000.000`. Model fiyatı bu ortamdan doğrulanamadığı için sayıya çevrilmedi. `.env` içine `OPENROUTER_PRICE_IN_PER_M` / `OPENROUTER_PRICE_OUT_PER_M` girilip `node eval.js` yeniden koşulursa rapora gerçek değer yazılır.
- Bonus kıyas (keyword-only vs JEV System One): ikinci sütun anahtar girildiğinde otomatik eklenir; şu an yalnızca tek sütun vardır, bonus iddia edilmiyor.
- Gecikme, karar motorunun süresidir; tarayıcıdaki bekleme döngüsü (en az 900 ms) ve YouTube oynatıcısının yüklenmesi dahil değildir.
- Anahtar kelime kuralları bu altın sete bakılarak yazıldığı için Top-1 iyimserdir; gerçek kullanıcı sorularında daha düşük olması beklenir.
