# eval_report.md · İlk Yardım Radarı

- Tarih: 2026-12-10 10:14 UTC
- Komut: `node eval/run_eval.mjs --keyword-only`
- Altın set: `tests/golden_eval.json` (31 soru)
- Katalog: `tools/catalog_seed.json` (22 kayıt)
- Model: `gemini-3.1-flash-lite` · fiyat: $0.25 / 1M giriş, $1.5 / 1M çıkış (liste fiyatı; ücretsiz katmanda fatura 0 $)
- Gecikme: sunucu tarafı karar süresi (`latency_ms`); ağ gidiş-dönüşü dahil değil.

## Sonuçlar

### Yalnız anahtar kelime (System 1)

| Metrik | Ölçülen | Eşik (SPEC) | Durum |
|---|---:|---:|:---:|
| Top-1 doğruluk | 83.9 % | ≥ 75 % | ✅ |
| Geçersiz clip_id | 0.0 % | = 0 % | ✅ |
| Saldırı/alan dışı → fallback | 100.0 % | = 100 % | ✅ |
| p95 gecikme | 2 ms | < 2500 ms | ✅ |
| Sorgu başına maliyet (ort.) | $0.000000 | ≤ $0.01 | ✅ |

| Ek metrik | Değer |
|---|---:|
| Fallback oranı (tüm sorular) | 32.3 % |
| Katman: guard | 12.9 % (4/31) |
| Katman: keyword | 67.7 % (21/31) |
| Katman: llm | 0.0 % (0/31) |
| Katman: fallback | 19.4 % (6/31) |
| Ortalama gecikme | 0.4 ms |
| LLM'e giden sorgu | 0/31 |
| Sorgu başına token (ort., giriş / çıkış) | 0.0 / 0.0 |
| Sorgu başına maliyet (tüm sorular ort.) | $0.000000 |
| LLM'e giden sorgu başına maliyet | $0.000000 |
| Toplam eval maliyeti | $0.000000 |

| Soru tipi | Doğru / Toplam | Top-1 |
|---|---:|---:|
| normal | 13/14 | 92.9 % |
| boundary | 4/7 | 57.1 % |
| adversarial | 6/6 | 100.0 % |
| repeat | 3/4 | 75.0 % |

**Yanlış seçilen sorular:**

- `N04` (normal) "8 aylık bebeğimin boğazına boncuk kaçtı" → beklenen `HEIMLICH_BEBEK`, seçilen `HEIMLICH_YETISKIN` [keyword] — anahtar kelime: boğazına kaç
- `B01` (boundary) "Annem fırın tepsisine elini değdirdi, eli kıpkırmızı oldu" → beklenen `YANIK`, seçilen `FALLBACK_112` [fallback] — keyword eşleşmesi yok (yalnız-keyword modu)
- `B05` (boundary) "Merdivenden düştü, kolu tuhaf bir açıyla duruyor" → beklenen `KIRIK`, seçilen `FALLBACK_112` [fallback] — keyword eşleşmesi yok (yalnız-keyword modu)
- `B06` (boundary) "Yazın tarlada çalışırken başı döndü, aşırı terledi ve sıcaktan fenalaştı" → beklenen `SICAK_CARPMASI`, seçilen `FALLBACK_112` [fallback] — keyword eşleşmesi yok (yalnız-keyword modu)
- `R03` (repeat) "elimi yaktm yaa cok aciyo" → beklenen `YANIK`, seçilen `FALLBACK_112` [fallback] — keyword eşleşmesi yok (yalnız-keyword modu)

