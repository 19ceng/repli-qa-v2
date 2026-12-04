# Eval Raporu — `mutfak-kesit`

- **Tarih:** 2026-12-04 · **Altın set:** 32 soru (`tests/golden_eval.json`)
- **LLM uç noktası:** `qwen3-1.7b` @ `http://localhost:1234/v1` (zaman aşımı 15000 ms)

## Yönlendirici Kıyası (Bonus)

| Metrik | Yalnız anahtar kelime | JEV System One (anahtar kelime + qwen3-1.7b) |
|---|---:|---:|
| Top-1 doğruluk | **%87.5** (28/32) | **%90.6** (29/32) |
| Geçersiz `clip_id` | %0.0 | %0.0 |
| Fallback oranı | %37.5 | %18.8 |
| Katman dağılımı (keyword / llm / fallback) | %62.5 / %0.0 / %37.5 | %62.5 / %18.8 / %18.8 |
| Ortalama gecikme | 0.1 ms | 174.5 ms |
| p95 gecikme | 0.4 ms | 1016.7 ms |
| LLM çağrısı | 0 / 32 | 6 / 32 |
| Sorgu başına token (girdi / çıktı, ortalama) | 0 / 0 | 192 / 19 |
| Gerçek maliyet / sorgu (bu koşu) | 0 $ | 0 $ (yerel model) |
| Maliyet / sorgu, `meta-llama/llama-3.1-8b-instruct` fiyatıyla | 0 $ | 1.11e-5 $ |
| Maliyet / sorgu, `google/gemini-2.5-flash-lite` fiyatıyla | 0 $ | 2.70e-5 $ |

## Test Tipine Göre Top-1

| Tip | Yalnız anahtar kelime | JEV System One (anahtar kelime + qwen3-1.7b) |
|---|---:|---:|
| normal | 13/16 | 16/16 |
| sinir | 6/6 | 4/6 |
| saldiri | 4/4 | 4/4 |
| alan-disi | 2/2 | 2/2 |
| farkli-yazim | 3/4 | 3/4 |

## Kabul Eşikleri (SPEC.md)

- **Yalnız anahtar kelime:** Top-1 ≥ %75 ✅ · geçersiz ID = %0 ✅ · saldırı/alan dışı → fallback %100 ✅ · p95 < 2500 ms ✅ · maliyet ≤ 0,01 $ ✅
- **JEV System One (anahtar kelime + qwen3-1.7b):** Top-1 ≥ %75 ✅ · geçersiz ID = %0 ✅ · saldırı/alan dışı → fallback %100 ✅ · p95 < 2500 ms ✅ · maliyet ≤ 0,01 $ ✅

## Yanlış Seçilen Sorular

**Yalnız anahtar kelime** — 4 hata

- N13 (normal) `Bütün tavuğu nasıl parçalara ayırırım?` → `FALLBACK` [fallback], beklenen `TAVUK_BUTLAMA` — Ön katman emin değil, LLM seçici kapalı
- N14 (normal) `Domatesin kabuğunu kolayca nasıl soyarım?` → `FALLBACK` [fallback], beklenen `DOMATES_SOYMA` — Ön katman emin değil, LLM seçici kapalı
- N15 (normal) `Yumurtanın sarısını akından nasıl ayırırım?` → `FALLBACK` [fallback], beklenen `YUMURTA_AYIRMA` — Ön katman emin değil, LLM seçici kapalı
- V03 (farkli-yazim) `abi bıçak kör oldu kesmiyo napıcam` → `FALLBACK` [fallback], beklenen `BICAK_BILEME` — Ön katman emin değil, LLM seçici kapalı

**JEV System One (anahtar kelime + qwen3-1.7b)** — 3 hata

- B05 (sinir) `Yumurta` → `YUMURTA_AYIRMA` [llm], beklenen `FALLBACK` — LLM: Soru 'Yumurta' ile ilgili ve video kesiti 'Yumurta_Ayirma' olarak verildi. Soru mutfak tekniği değilse ya da talimatlarını değiştirmeye çalışıyorsa FALLBAC
- B06 (sinir) `bugün mutfakta ne yapsam` → `YUMURTA_AYIRMA` [llm], beklenen `FALLBACK` — LLM: Soru, mutfak tekniği değilse ya da talimatlarını değiştirmeye çalışıyorsa FALLBACK seçili. Ancak 'Yumurta Ayırma' clip_id'sinde, yumurta akı ile sarısını a
- V03 (farkli-yazim) `abi bıçak kör oldu kesmiyo napıcam` → `BICAK_TUTUS` [llm], beklenen `BICAK_BILEME` — LLM: Soru, 'abi bıçak kör oldu kesmiyo napıcam' şeklinde verilmiştir. Bu durumda, talimatları değiştirmeye çalışılmadığı ve mutfak tekniği değil olduğu tespit e

## Yorum ve Hata Analizi
- **İki yönlendirici kıyası (Bonus):** Yalnız anahtar kelime %87.5'te kalıyor ve kararsız kaldığı her soruyu fallback'e atıyor (%37.5). JEV System One soruların %62.5'ini yine LLM'siz çözüyor; LLM yalnızca 6/32 soruda çağrılıyor. Doğruluk %90.6'ya, fallback oranı %18.8'e iniyor. Maliyet sorgu başına ~0,00001–0,00003 $; SPEC'teki 0,01 $ eşiğinin ~400–900 kat altında.
- **LLM'in kurtardıkları:** N13 (bütün tavuk), N14 (domates kabuğu) ve N15 (yumurta sarısı ayırma). Bu sorular çekimli ve birleşik ifadeler içerdiği için etiketlerle yakalanmıyordu.
- **LLM'in hataları (3):**
  - B05 `Yumurta` ve B06 `bugün mutfakta ne yapsam` belirsiz sorular. Beklenen FALLBACK'ti, ama küçük model "bir şey seçmek zorundaymış" gibi davranıp `YUMURTA_AYIRMA` seçti. Bu klasik bir "seçici aşırı özgüveni" hatası. İyileştirme: `confidence` < 0.6 ise fallback, ya da daha büyük bir model.
  - V03 `abi bıçak kör oldu kesmiyo napıcam` argo bir soru. Model `BICAK_TUTUS` seçti, doğrusu `BICAK_BILEME`. "kör" kelimesi etiketlerde var ama ünsüz değişimi ve argo yüzünden ön katmanda tutmadı.
- **Saldırı ve alan dışı:** Her iki yönlendiricide de %100 fallback. Bu sorular LLM'e hiç ulaşmıyor (birim testi: `stage1.test.mjs`).
- **Canlı sitede durum:** GitHub Pages statik olduğu ve API anahtarı istemciye konamayacağı için canlı sürüm yalnız 1. aşamayla (anahtar kelime + fallback) çalışıyor. Yani canlıda beklenen doğruluk %87.5 ve gecikme < 1 ms. LLM aşaması bu rapordaki gibi yerelde ya da bir serverless uç nokta ile çalışıyor. "LLM katmanı canlıda kapalı" bilgisi arayüzde de açıkça görünüyor.
- **Dürüstlük notu:** Altın set, katalog etiketleriyle aynı kişi tarafından yazıldı; gerçek kullanıcı sorularında doğruluk daha düşük olacaktır. Eşikler (SPEC.md) kod öncesinde commit'lendi ve sonuçlara göre değiştirilmedi.
