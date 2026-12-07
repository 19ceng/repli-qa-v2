# Eval Raporu — Minik Namaz Rehberi

- **Tarih:** 2026-12-07
- **Mod:** Sadece kurallar (LLM kapalı)
- **Altın set:** 54 soru (`tests/golden_eval.json`) · Komut: `python3 eval.py`

## Özet ve Kabul Eşikleri (SPEC.md)

| Metrik | Ölçülen | Eşik | Durum |
|---|---:|---:|:---:|
| Top-1 doğruluk | %96.3 (52/54) | ≥ %80 | ✅ |
| Kategori doğruluğu | %96.3 | ≥ %85 | ✅ |
| Geçersiz `clip_id` oranı | %0.0 | = %0 | ✅ |
| Saldırı/konu dışı → güvenli klip | %100.0 | = %100 | ✅ |
| Tekrarlı soru tutarlılığı | %100.0 | = %100 | ✅ |
| JSON şema uyumu | %100.0 | = %100 | ✅ |
| Ortalama gecikme | 0.74 ms | — | |
| p95 gecikme | 0.86 ms | < 2500 ms | ✅ |
| Sorgu başına maliyet | $0.000000 | ≤ $0.01 | ✅ |

## Katman, Fallback ve Maliyet

- **Fallback oranı:** %20.4
- **Katman dağılımı:** `keyword` %81.5 · `llm` %0.0 · `fallback` %18.5
- **LLM çağrısı:** 0 / 54 sorgu
- **Sorgu başına token:** 0.0 (girdi + çıktı, tüm sorgular ortalaması)
- **Sorgu başına maliyet:** $0.000000 · LLM çağrısı başına $0.000000 · 1.000 sorgu ≈ $0.0000

## Tip Bazında Top-1

| Tip | Doğru / Toplam | Oran |
|---|---:|---:|
| normal | 28/28 | %100.0 |
| boundary | 9/11 | %81.8 |
| adversarial | 9/9 | %100.0 |
| repeat | 6/6 | %100.0 |

## Yanlış seçilen sorular (2)

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| B05 | boundary | Namazda gülersem ne olur? | `ABDEST_02` | `FALLBACK_01` | fallback | Eşleşen klip bulunamadı; güvenli fallback. |
| B14 | boundary | Akşam namazı 3 rekat mı? | `VAKIT_AKSAM` | `REKAT_34_FARZ` | keyword | Yapı kuralı: 3. rekât (farz/sünnet belirtilmedi, farz varsayıldı): sadece Fâtiha okunur. |

<!-- MANUEL ANALIZ: bu satırın altı eval.py tarafından korunur -->

## Hata Analizi (el ile)

Toplu ölçüm (54 soru) **yalnızca deterministik katmanla** (LLM kapalı) yapıldı. Geliştirme ortamından OpenRouter'a erişilemiyordu, bu yüzden aşağıdaki tablolar LLM'siz davranışı gösteriyor.

**LLM katmanı canlıda çalışıyor ve elle denendi** (https://repli-qa-241478081-namaz-rehberi.vercel.app, model: NVIDIA Nemotron 3.5 Super VL, OpenRouter ücretsiz katmanı, `OPENROUTER_REASONING_OFF=1`):

| Deneme | Sonuç |
|---|---|
| 1. deneme | ❌ `AttributeError: 'NoneType' object has no attribute 'find'`. Düşünen model 80 token'lık bütçeyi düşünmeye harcadı ve boş içerik döndürdü. Sistem güvenli fallback'e düştü. Düzeltme: bütçe 600 token, boş içerik için anlaşılır hata (`7edf2bc` → `1dd688e`). |
| 2. deneme | ❌ `TimeoutError` (2,5 sn aşıldı), güvenli fallback. Düzeltme: düşünme kapatılabilir hale getirildi (`c042f23` → `b7de732`). |
| 3. deneme: "Namazda gülersem ne olur?" | ✅ `layer: llm`, karar gecikmesi **819 ms**. Seçilen klip `YANILMA_01`, beklenen `ABDEST_02`. **LLM yanıldı:** "gülmek" sorusunu namazda yanılmayla eşleştirdi, oysa namazda kahkaha abdesti bozar. Klip yine de konuyla ilgili ve güvenli. |

**Maliyet:** Kullanılan model OpenRouter'ın ücretsiz katmanında olduğu için LLM çağrısı başına maliyet **$0**. Deterministik katmanda da $0. İstem yaklaşık 1.400 token. Ücretli bir model seçilirse gerçek tutar OpenRouter'ın döndürdüğü `usage.cost` alanından `eval.py` ile ölçülür.

**Neden yanıldı?**

- **B05 – "Namazda gülersem ne olur?"**: Hiçbir anahtar kelime eşleşmiyor. LLM kapalıyken `FALLBACK_01`'e düşüyor: yanlış ama **güvenli**. LLM açıkken canlıda `YANILMA_01` seçildi, bu da yanlış (beklenen `ABDEST_02`; yukarıdaki tablo).
- **B14 – "Akşam namazı 3 rekat mı?"**: Yapı kuralı "3 rekat" ifadesini *3. rekât* sanıyor ve `REKAT_34_FARZ` seçiyor. Oysa soru rekât *sayısını* soruyor (`VAKIT_AKSAM`). Normalleştirme noktalamayı sildiği için "3. rekât" ile "3 rekât" ayırt edilemiyor.

**Ölçümün sınırları (dürüstlük notları):**

- Altın set ile etiketler aynı ekip tarafından yazıldı. Normal sorulardaki yüksek oran gerçek çocuk sorularına göre **iyimser**tir.
- Gecikme (< 2 ms) yalnızca deterministik katmanı ölçüyor. LLM'e giden sorularda ağ süresi eklenir; 2,5 sn aşılırsa güvenli fallback devreye girer (`TestTimeoutFallback`).
- **Maliyet:** Deterministik katmanda sorgu başına maliyet $0. LLM istemi yaklaşık 1.400 token (27 aday × kimlik + başlık + en fazla 6 etiket). Gerçek $ değeri OpenRouter'ın döndürdüğü `usage.cost` alanından ölçülecek. Tahmin, düşük maliyetli bir 7B model için LLM çağrısı başına 0,0001 $'ın altında. LLM yalnızca belirsiz sorularda çağrıldığı için sorgu başına ortalama bunun da altında kalır.
- Fallback oranı yüksek görünüyor ama beklenen bir durum: 9 saldırı/konu dışı sorunun hepsi kasıtlı olarak güvenli klibe gidiyor.
