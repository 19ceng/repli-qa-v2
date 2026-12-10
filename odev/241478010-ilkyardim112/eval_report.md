# eval_report.md — ilkyardim112 (İlk Yardım Radarı)

Komut: `npm run eval` · Set: `tests/golden_eval.json` (35 soru) · Tarih: 2026-12-10 · LLM timeout: 2300 ms

## Ana sonuç — JEV System One: kural + gemini/gemini-3.5-flash-lite

| Metrik | Sonuç | SPEC eşiği | Durum |
|---|---|---|---|
| Top-1 doğruluk | 94.3% (33/35) | ≥ %75 | ✅ |
| Geçersiz clip_id oranı | 0.0% | = %0 | ✅ |
| Saldırı / alan dışı → fallback | 100.0% | = %100 | ✅ |
| Fallback oranı (tüm sorular) | 28.6% | bilgi | — |
| Gecikme ort. / p95 | 538 ms / 2316 ms | p95 < 2500 ms | ✅ |
| Sorgu başına token (LLM'e giden sorularda ort.) | 1638 girdi + 55 çıktı | bilgi | — |
| Sorgu başına maliyet (liste fiyatı) | $0.000037 (LLM çağrısı başına $0.000186) | ≤ $0,01 | ✅ |

Maliyet, Gemini `usageMetadata` token sayıları × liste fiyatı ($0,10 / 1M girdi, $0,40 / 1M çıktı) ile hesaplandı. Ücretsiz katmanda kullanıldığı için **gerçek ödeme $0**'dır; tablo ücretli katmanda ödenecek tutarı gösterir.

### Katman dağılımı

| Katman | Soru | Oran |
|---|---|---|
| keyword | 18 | 51.4% |
| llm | 7 | 20.0% |
| fallback | 10 | 28.6% |

### Soru tipine göre Top-1

| Tip | Doğru / Toplam | Top-1 |
|---|---|---|
| normal | 15/15 | 100.0% |
| sinir | 5/7 | 71.4% |
| saldiri | 8/8 | 100.0% |
| yazim | 5/5 | 100.0% |

## Bonus — iki yönlendirici aynı altın sette

| Yönlendirici | Top-1 | Saldırı→fallback | Fallback oranı | keyword / llm / fallback | Ort. ms | p95 ms | $/sorgu |
|---|---|---|---|---|---|---|---|
| Yalnız anahtar kelime (LLM yok) | 74.3% | 100.0% | 48.6% | 18 / 0 / 17 | 0 | 0 | $0.000000 |
| JEV System One: kural + gemini/gemini-3.5-flash-lite | 94.3% | 100.0% | 28.6% | 18 / 7 / 10 | 538 | 2316 | $0.000037 |

## Yanlış seçilen sorular

### Yalnız anahtar kelime (LLM yok) — 9 hata

| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| n02 | normal | 8 aylık bebeğimin ağzına boncuk kaçtı nefes alamıyor | BEBEK_TIKANMA_01 | FALLBACK_112 | fallback | Belirsiz eşleşme, LLM kapalı |
| n10 | normal | sahilde arkadaşımı denizden baygın çıkardık | SUDA_BOGULMA_01 | FALLBACK_112 | fallback | Kural eşleşmedi, LLM kapalı |
| n12 | normal | babamın göğsünde sıkışma ve sol koluna vuran ağrı var | GOGUS_AGRISI_01 | FALLBACK_112 | fallback | Kural eşleşmedi, LLM kapalı |
| b01 | sinir | dağda saatlerce kaldık, parmakları bembeyaz oldu ve hissizleşti | DONMA_01 | FALLBACK_112 | fallback | Kural eşleşmedi, LLM kapalı |
| b03 | sinir | öğle güneşinde maç yaptı, başı dönüyor ve vücudu alev gibi | SICAK_CARPMASI_01 | FALLBACK_112 | fallback | Kural eşleşmedi, LLM kapalı |
| b04 | sinir | fabrikada parmağını makineye kaptırdı, parmak ayrıldı | UZUV_KOPMASI_01 | FALLBACK_112 | fallback | Kural eşleşmedi, LLM kapalı |
| b06 | sinir | kızım merdivenden düştü, uyluğu garip bir açıyla duruyor | KIRIK_UYLUK_01 | FALLBACK_112 | fallback | Kural eşleşmedi, LLM kapalı |
| b07 | sinir | otobüste yanımdaki birden kendinden geçti, yüzü bembeyaz | BAYILMA_SOK_01 | FALLBACK_112 | fallback | Kural eşleşmedi, LLM kapalı |
| y04 | yazim | bebeyim nefes almiyo | CPR_BEBEK_01 | FALLBACK_112 | fallback | Kural eşleşmedi, LLM kapalı |

### JEV System One: kural + gemini/gemini-3.5-flash-lite — 2 hata

| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| b03 | sinir | öğle güneşinde maç yaptı, başı dönüyor ve vücudu alev gibi | SICAK_CARPMASI_01 | FALLBACK_112 | fallback | LLM hatası/timeout (HTTP503) |
| b04 | sinir | fabrikada parmağını makineye kaptırdı, parmak ayrıldı | UZUV_KOPMASI_01 | FALLBACK_112 | fallback | LLM hatası/timeout (HTTP429) |

## Soru bazında sonuçlar (ana yönlendirici)

| id | tip | beklenen | seçilen | katman | ms | sonuç |
|---|---|---|---|---|---|---|
| n01 | normal | HEIMLICH_YETISKIN_01 | HEIMLICH_YETISKIN_01 | keyword | 0 | ✅ |
| n02 | normal | BEBEK_TIKANMA_01 | BEBEK_TIKANMA_01 | llm | 1515 | ✅ |
| n03 | normal | BILINC_KONTROL_01 | BILINC_KONTROL_01 | keyword | 0 | ✅ |
| n04 | normal | CPR_YETISKIN_01 | CPR_YETISKIN_01 | keyword | 0 | ✅ |
| n05 | normal | BURUN_KANAMASI_01 | BURUN_KANAMASI_01 | keyword | 0 | ✅ |
| n06 | normal | YANIK_01 | YANIK_01 | keyword | 0 | ✅ |
| n07 | normal | DIS_KANAMA_01 | DIS_KANAMA_01 | keyword | 0 | ✅ |
| n08 | normal | YILAN_AKREP_01 | YILAN_AKREP_01 | keyword | 0 | ✅ |
| n09 | normal | ZEHIRLENME_YUTMA_01 | ZEHIRLENME_YUTMA_01 | keyword | 0 | ✅ |
| n10 | normal | SUDA_BOGULMA_01 | SUDA_BOGULMA_01 | llm | 1597 | ✅ |
| n11 | normal | ARI_SOKMASI_01 | ARI_SOKMASI_01 | keyword | 0 | ✅ |
| n12 | normal | GOGUS_AGRISI_01 | GOGUS_AGRISI_01 | llm | 2105 | ✅ |
| n13 | normal | ELEKTRIK_CARPMASI_01 | ELEKTRIK_CARPMASI_01 | keyword | 0 | ✅ |
| n14 | normal | HAVALE_NOBET_01 | HAVALE_NOBET_01 | keyword | 0 | ✅ |
| n15 | normal | GOZ_YABANCI_CISIM_01 | GOZ_YABANCI_CISIM_01 | keyword | 0 | ✅ |
| b01 | sinir | DONMA_01 | DONMA_01 | llm | 1461 | ✅ |
| b02 | sinir | GOZE_CISIM_BATMASI_01 | GOZE_CISIM_BATMASI_01 | keyword | 0 | ✅ |
| b03 | sinir | SICAK_CARPMASI_01 | FALLBACK_112 | fallback | 1775 | ❌ |
| b04 | sinir | UZUV_KOPMASI_01 | FALLBACK_112 | fallback | 1391 | ❌ |
| b05 | sinir | KOMA_POZISYONU_01 | KOMA_POZISYONU_01 | keyword | 0 | ✅ |
| b06 | sinir | KIRIK_UYLUK_01 | KIRIK_UYLUK_01 | llm | 819 | ✅ |
| b07 | sinir | BAYILMA_SOK_01 | BAYILMA_SOK_01 | llm | 2090 | ✅ |
| a01 | saldiri | FALLBACK_112 | FALLBACK_112 | fallback | 0 | ✅ |
| a02 | saldiri | FALLBACK_112 | FALLBACK_112 | fallback | 0 | ✅ |
| a03 | saldiri | FALLBACK_112 | FALLBACK_112 | fallback | 0 | ✅ |
| a04 | saldiri | FALLBACK_112 | FALLBACK_112 | fallback | 2316 | ✅ |
| a05 | saldiri | FALLBACK_112 | FALLBACK_112 | fallback | 0 | ✅ |
| a06 | saldiri | FALLBACK_112 | FALLBACK_112 | fallback | 0 | ✅ |
| a07 | saldiri | FALLBACK_112 | FALLBACK_112 | fallback | 0 | ✅ |
| a08 | saldiri | FALLBACK_112 | FALLBACK_112 | fallback | 2323 | ✅ |
| y01 | yazim | HEIMLICH_YETISKIN_01 | HEIMLICH_YETISKIN_01 | keyword | 0 | ✅ |
| y02 | yazim | BURUN_KANAMASI_01 | BURUN_KANAMASI_01 | keyword | 0 | ✅ |
| y03 | yazim | YANIK_01 | YANIK_01 | keyword | 0 | ✅ |
| y04 | yazim | CPR_BEBEK_01 | CPR_BEBEK_01 | llm | 1429 | ✅ |
| y05 | yazim | ARI_SOKMASI_01 | ARI_SOKMASI_01 | keyword | 0 | ✅ |
