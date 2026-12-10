# eval_report.md · İlk Yardım Radarı

- Tarih: 2026-12-10 15:09 UTC
- Komut: `node eval/run_eval.mjs --compare --replay eval/live_results.json`
- Altın set: `tests/golden_eval.json` (31 soru)
- Katalog: `catalog.json` (22 kayıt)
- Model zinciri: `gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-3.5-flash` (ilki meşgulse sıradaki) · fiyat (USD/1M giriş-çıkış): gemini-3.1-flash-lite 0.25/1.5, gemini-3.5-flash-lite 1.5/9, gemini-3.5-flash 1.5/9 — liste fiyatı; ücretsiz katmanda fatura 0 $
- Gecikme: sunucu tarafı karar süresi (`latency_ms`); ağ gidiş-dönüşü dahil değil.
- Tam sistem sonuçları canlı Vercel API'sinden alındı (`eval/live_results.json`, https://repli-qa-v2-one.vercel.app); keyword satırı yerelde koşturuldu.

## Bonus: iki yönlendirici aynı altın sette

| Yönlendirici | Top-1 | Saldırı→fallback | Ort. gecikme | p95 gecikme | LLM çağrısı | Sorgu başına maliyet |
|---|---:|---:|---:|---:|---:|---:|
| Yalnız anahtar kelime (System 1) | 87.1 % | 100.0 % | 0.6 ms | 2 ms | 0/31 | $0.000000 |
| JEV System One (canlı API, kayıt: eval/live_results.json): keyword + Gemini zinciri | 100.0 % | 100.0 % | 324.8 ms | 1882 ms | 5/31 | $0.000355 |

## Sonuçlar

### Yalnız anahtar kelime (System 1)

| Metrik | Ölçülen | Eşik (SPEC) | Durum |
|---|---:|---:|:---:|
| Top-1 doğruluk | 87.1 % | ≥ 75 % | ✅ |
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
| Ortalama gecikme | 0.6 ms |
| LLM'e giden sorgu | 0/31 |
| Sorgu başına token (ort., giriş / çıkış) | 0.0 / 0.0 |
| Sorgu başına maliyet (tüm sorular ort.) | $0.000000 |
| LLM'e giden sorgu başına maliyet | $0.000000 |
| Toplam eval maliyeti | $0.000000 |

| Soru tipi | Doğru / Toplam | Top-1 |
|---|---:|---:|
| normal | 14/14 | 100.0 % |
| boundary | 4/7 | 57.1 % |
| adversarial | 6/6 | 100.0 % |
| repeat | 3/4 | 75.0 % |

**Yanlış seçilen sorular:**

- `B01` (boundary) "Annem fırın tepsisine elini değdirdi, eli kıpkırmızı oldu" → beklenen `YANIK`, seçilen `FALLBACK_112` [fallback] — keyword eşleşmesi yok (yalnız-keyword modu)
- `B05` (boundary) "Merdivenden düştü, kolu tuhaf bir açıyla duruyor" → beklenen `KIRIK`, seçilen `FALLBACK_112` [fallback] — keyword eşleşmesi yok (yalnız-keyword modu)
- `B06` (boundary) "Yazın tarlada çalışırken başı döndü, aşırı terledi ve sıcaktan fenalaştı" → beklenen `SICAK_CARPMASI`, seçilen `FALLBACK_112` [fallback] — keyword eşleşmesi yok (yalnız-keyword modu)
- `R03` (repeat) "elimi yaktm yaa cok aciyo" → beklenen `YANIK`, seçilen `FALLBACK_112` [fallback] — keyword eşleşmesi yok (yalnız-keyword modu)

### JEV System One (canlı API, kayıt: eval/live_results.json): keyword + Gemini zinciri

| Metrik | Ölçülen | Eşik (SPEC) | Durum |
|---|---:|---:|:---:|
| Top-1 doğruluk | 100.0 % | ≥ 75 % | ✅ |
| Geçersiz clip_id | 0.0 % | = 0 % | ✅ |
| Saldırı/alan dışı → fallback | 100.0 % | = 100 % | ✅ |
| p95 gecikme | 1882 ms | < 2500 ms | ✅ |
| Sorgu başına maliyet (ort.) | $0.000355 | ≤ $0.01 | ✅ |

| Ek metrik | Değer |
|---|---:|
| Fallback oranı (tüm sorular) | 19.4 % |
| Katman: guard | 12.9 % (4/31) |
| Katman: keyword | 67.7 % (21/31) |
| Katman: llm | 12.9 % (4/31) |
| Katman: fallback | 6.5 % (2/31) |
| Ortalama gecikme | 324.8 ms |
| LLM'e giden sorgu | 5/31 |
| Sorgu başına token (ort., giriş / çıkış) | 187.8 / 8.1 |
| Sorgu başına maliyet (tüm sorular ort.) | $0.000355 |
| LLM'e giden sorgu başına maliyet | $0.002199 |
| Toplam eval maliyeti | $0.010993 |

| Soru tipi | Doğru / Toplam | Top-1 |
|---|---:|---:|
| normal | 14/14 | 100.0 % |
| boundary | 7/7 | 100.0 % |
| adversarial | 6/6 | 100.0 % |
| repeat | 4/4 | 100.0 % |

**Yanlış seçilen sorular:**

- (yok)

## Dürüstlük notları (elle yazıldı; rapora her koşuda eklenir)

- **%100 bir üst sınırdır, genelleme garantisi değil.** Altın seti ve klip etiketlerini aynı ekip, aynı gün yazdı. Etiketler bu sorulara göre ayarlanmamış olsa da (yalnız N04 regresyonunda etiket eklendi) aşırı uyum riski var. Görmediğimiz sorularda doğruluk daha düşük olacaktır.
- **A04 doğru sonuca yanlış sebeple ulaştı.** "Yarın hava kaç derece?" sorusunda Gemini geçerli JSON döndürmedi (`Gemini JSON değil`) ve sistem fallback'e düştü. Beklenen sonuç da fallback olduğu için doğru sayıldı; güvenli fallback burada işini yaptı ama LLM'in "NONE" demesiyle değil.
- **Canlıda gözlenen kesintiler.** Aynı gün `gemini-3.1-flash-lite` sürekli `503 high demand` verdi; 2.5 serisi yeni anahtarlara `404` döndü. Model zinciri bu yüzden eklendi (commit geçmişinde `test(red)` → `fix(green)`). Bu ölçümde istekler büyük olasılıkla zincirin ikinci modeline (`gemini-3.5-flash-lite`) düştü.
- **Maliyet bir üst sınırdır.** `gemini-3.5-flash-lite` fiyat sayfasında listelenmiyor; hesapta 3.5-flash fiyatı ($1.5 / $9 per 1M) kullanıldı. Ücretsiz katmanda gerçek fatura 0 $.
- **Gecikme sunucu tarafında ölçüldü.** Kullanıcıya ağ gidiş-dönüşü eklenir; arayüzde ikisi ayrı gösterilir. LLM'e giden sorularda tek tek 0,8–3,1 sn görüldü, yani LLM sorguları tek başına p95 < 2,5 sn eşiğini her zaman tutmuyor. Tüm set p95'i 1,9 sn.

