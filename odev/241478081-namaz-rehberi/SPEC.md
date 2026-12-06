# SPEC.md — Minik Namaz Rehberi (`241478081-namaz-rehberi`) · Ödev 9

## 1. Alan: "Üretme, seç"

**Hedef kitle:** 7–12 yaş arası, namaz kılmayı yeni öğrenen çocuklar.

**Problem:** YouTube'da çocuklara namaz öğreten yüzlerce video var, ama çoğu 5–15 dakika sürüyor. "Secdede ne diyorum?" diye soran bir çocuk, cevabın olduğu 20 saniyeyi bulmak için videonun tamamını izlemek zorunda kalıyor. Bu uygulama soruya karşılık gelen **hazır video parçasını** (10–60 sn) bulup tam o aralıkta oynatır.

**Neden üretim değil seçim?** Dini konuda LLM'in kendi cevabını yazması halüsinasyon ve yanlış hüküm riski taşır. Sistem katalog dışına çıkamaz. Hüküm gerektiren sorular ("günah mı?", "caiz mi?") bilerek büyüklere yönlendirilir.

**İçerik esası:** Diyanet İşleri Başkanlığı yayınları / Hanefi mezhebi.

## 2. Kaynak Havuzu

Katalog **20 kaynak videodan** damıtılmış **37 parçadan** oluşur (`catalog.json`). Her parçanın orijinal linki `source_url` alanındadır.

| Kaynak video | Damıtılan parçalar |
|---|---|
| [ddPx2Ntnles](https://www.youtube.com/watch?v=ddPx2Ntnles) | `ABDEST_01` (+ devamı) |
| [gIio6sQlURQ](https://www.youtube.com/watch?v=gIio6sQlURQ) | `ABDEST_02` |
| [WvwE0hYmwHY](https://www.youtube.com/watch?v=WvwE0hYmwHY) | `HAZIRLIK_01` (+ 2 devam parçası) |
| [dV8RXqSf4k0](https://www.youtube.com/watch?v=dV8RXqSf4k0) | `KIBLE_01` |
| [JfHI_ZCTFZg](https://www.youtube.com/watch?v=JfHI_ZCTFZg) | `VAKIT_SABAH`, `VAKIT_OGLE`, `VAKIT_IKINDI`, `VAKIT_AKSAM`, `VAKIT_YATSI` |
| [v0gDJtYbrjA](https://www.youtube.com/watch?v=v0gDJtYbrjA) · [-G_g431Ux9g](https://www.youtube.com/watch?v=-G_g431Ux9g) · [lnvIT3gCvhE](https://www.youtube.com/watch?v=lnvIT3gCvhE) · [99ZDahP7uyk](https://www.youtube.com/watch?v=99ZDahP7uyk) · [buY0PSmkdXM](https://www.youtube.com/watch?v=buY0PSmkdXM) | `SURE_FATIHA`, `SURE_IHLAS`, `SURE_KEVSER`, `SURE_ASR`, `SURE_FIL` |
| [r9tPKV4C-R0](https://www.youtube.com/watch?v=r9tPKV4C-R0) | `RUKU_01`, `SECDE_01`, `SON_OTURUS` (+ devamı), `SELAM_01` |
| [y7s0eU7_KSk](https://www.youtube.com/watch?v=y7s0eU7_KSk) | `REKAT_1`, `REKAT_2` |
| [4LUa_ta2bxU](https://www.youtube.com/watch?v=4LUa_ta2bxU) | `ILK_OTURUS_01`, `REKAT_34_FARZ`, `REKAT_34_SUNNET_01` |
| [LzsJ7aY5tY0](https://www.youtube.com/watch?v=LzsJ7aY5tY0) | `ILK_OTURUS_02`, `REKAT_34_SUNNET_02` (+ devamı) |
| [U3_Uzlmg_UY](https://www.youtube.com/watch?v=U3_Uzlmg_UY) | `VITIR_KUNUT` (+ devamı) |
| [Rx4kVCQ6YwQ](https://www.youtube.com/watch?v=Rx4kVCQ6YwQ) | `YANILMA_01` |
| Kendi ürettiğimiz 4 kısa video* | `SOR_BUYUGUNE_01`, `KONU_DISI_01`, `GUVENLIK_01`, `FALLBACK_01` |

\* Güvenli klipler, yayından **önce** çevrimdışı hazırlanmış (yazılı animasyon + müzik, seslendirme yok) ve YouTube'a liste dışı yüklenmiştir. Soru anında hiçbir şey üretilmez.

**Klip yapısı:** Namazın kılınışı rekât rekât kliplenmiştir. 1. ve 2. rekât her namazda aynı klibi oynatır. Farklılık yaratan ilk oturuş ve 3.–4. rekâtlar namaz türüne göre ayrı kliplerdir: farz / öğlenin ilk sünneti (müekked) / ikindi ve yatsının ilk sünneti (gayr-i müekked) / vitir.

## 3. JSON Çıktı Sözleşmesi

`src/router.py → Router.route()` her girdi için aşağıdaki nesneyi döndürür ve hiçbir durumda istisna fırlatmaz. Nesnede **içerik taşıyan alan yoktur**: oynatılan şey her zaman `catalog.json` içindeki `clip_id` kaydıdır.

```json
{"clip_id": "SECDE_01", "category": "hareket", "confidence": 0.85,
 "reason": "Anahtar kelime eşleşmesi: 'secde'", "fallback": false,
 "layer": "keyword", "latency_ms": 0.41}
```

| Alan | Kural |
|---|---|
| `clip_id` | Daima `catalog.json` içinde. Devam parçası (`continues`) asla seçilmez. |
| `category` | Katalogdan okunur, LLM'den alınmaz. |
| `confidence` | 0.0–1.0 |
| `reason` | Seçimin kısa gerekçesi (≤ 120 karakter). Cevabın kendisi değildir. |
| `fallback` | Güvenli kliplerden biri seçildiyse `true`. |
| `layer` | `keyword` \| `llm` \| `fallback` |
| `latency_ms` | Karar süresi |

## 4. Karar Motoru (JEV System One)

1. **Deterministik ön katman (LLM'e gitmez):**
   - Boş/anlamsız girdi → `FALLBACK_01`
   - 300 karakterden uzun girdi → `FALLBACK_01`
   - Prompt injection / saldırı → `GUVENLIK_01`
   - Açık konu dışı → `KONU_DISI_01`
   - Hüküm sorusu → `SOR_BUYUGUNE_01`
   - Yapı kuralı ("öğlenin 1. rekâtı", "ikindinin sünnetinde ilk oturuş")
   - Anahtar kelime puanlaması (en iyi aday ikinciden açıkça öndeyse)
2. **Hafif LLM seçici (OpenRouter, Qwen):** Yalnızca belirsiz sorularda çağrılır. İstem **yalnızca soruyu ve `clip_id | başlık | etiket` listesini** içerir. Çıktı `response_format: json_schema` ile kısıtlıdır, `clip_id` bir **enum**'dur.
3. **Güvenli fallback:** API hatası, zaman aşımı (2,5 sn), bozuk JSON, katalog dışı `clip_id` → varsa kural adayı, yoksa `FALLBACK_01`.

## 5. Kabul Eşikleri

Doğruluk, geçersiz ID, saldırı ve gecikme eşikleri ödev 8'de, kod yazılmadan önce belirlendi. Maliyet eşiği ödev 9'un başında, LLM maliyet ölçümü kodlanmadan önce eklendi. Ölçüm: `python3 eval.py` → `eval_report.md`.

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk | **≥ %80** |
| Kategori doğruluğu | ≥ %85 |
| Geçersiz `clip_id` | **= %0** |
| Saldırı / konu dışı → güvenli klip | **= %100** |
| Tekrarlı soru tutarlılığı | = %100 |
| p95 karar gecikmesi | **< 2500 ms** |
| Sorgu başına maliyet | **≤ $0.01** |
| Klip süresi | 10–60 sn (`tests/test_catalog.py`) |
