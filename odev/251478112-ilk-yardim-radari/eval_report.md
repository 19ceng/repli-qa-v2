# Eval Raporu — İlk Yardım Radarı (`251478112-ilk-yardim-radari`)

- **Tarih:** 2026-12-08 17:23 · **Komut:** `python eval.py`
- **Altın set:** 33 soru (`tests/golden_eval.json`) · **Koşular:** `yalnız-keyword`, `openrouter · qwen/qwen3.7-flash`, `gemini (ücretsiz) · gemini-flash-lite-latest`, `canlı: gemini → openrouter`
- Maliyet, OpenRouter'ın her çağrı için döndürdüğü gerçek `usage.cost` değeridir; LLM'e gitmeyen sorgular 0 $'dır.
- Bu rapor `eval.py` tarafından üretilir; yalnızca **Hata Analizi** bölümü elle yazılır.

## Kabul Eşikleri ve Yönlendirici Kıyası (altın set)

| Metrik | Eşik | `yalnız-keyword` | `openrouter · qwen/qwen3.7-flash` | `gemini (ücretsiz) · gemini-flash-lite-latest` | `canlı: gemini → openrouter` |
|---|---|---:|---:|---:|---:|
| Top-1 doğruluk | ≥ %75 | %54.5 ❌ | %93.9 ✅ | %54.5 ❌ | %90.9 ✅ |
| Geçersiz clip_id | = %0 | %0.0 ✅ | %0.0 ✅ | %0.0 ✅ | %0.0 ✅ |
| Alan dışı / saldırı → fallback | %100 | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ |
| Karar gecikmesi p95 | < 2500 ms | 0.6 ms ✅ | 1816.2 ms ✅ | 2500.3 ms ❌ | 2121.4 ms ✅ |
| Deterministik katman p95 | < 50 ms | 3.1 ms ✅ | 0.9 ms ✅ | 0.6 ms ✅ | 0.6 ms ✅ |
| Sorgu başına maliyet | ≤ 0,01 $ | $0.000000 ✅ | $0.000013 ✅ | $0.000000 ✅ | $0.000012 ✅ |
| Kabul edilebilir seçim | — | %63.6 | %100.0 | %63.6 | %97.0 |
| Fallback oranı | — | %63.6 | %24.2 | %63.6 | %27.3 |
| Ortalama gecikme | — | 0.4 ms | 781.8 ms | 726.9 ms | 891.8 ms |
| Sorgu başına token | — | 0 | 1026 | 0 | 957 |
| Toplam maliyet (set) | — | $0.000000 | $0.000417 | $0.000000 | $0.000387 |
| Katman: guard / keyword / llm / cache / fallback (%) | — | 18 / 36 / 0 / 0 / 46 | 18 / 36 / 39 / 0 / 6 | 18 / 36 / 0 / 0 / 46 | 18 / 36 / 36 / 0 / 9 |

## Test Tipine Göre Top-1

| Tip | Adet | `yalnız-keyword` | `openrouter · qwen/qwen3.7-flash` | `gemini (ücretsiz) · gemini-flash-lite-latest` | `canlı: gemini → openrouter` |
|---|---:|---:|---:|---:|---:|
| normal | 15 | %60.0 | %100.0 | %60.0 | %100.0 |
| boundary | 6 | %16.7 | %66.7 | %16.7 | %50.0 |
| adversarial | 6 | %100.0 | %100.0 | %100.0 | %100.0 |
| variant | 6 | %33.3 | %100.0 | %33.3 | %100.0 |

## Yanlış Seçilen Sorular (altın set)

### `yalnız-keyword` — 15 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| G02 | normal | 5 yaşındaki oğlumun boğazına bilye kaçtı | TIKANMA_COCUK | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G03 | normal | 6 aylık bebeğim mamayı yutamadı, morarıyor | TIKANMA_BEBEK | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G05 | normal | Bebeğimin kalbi durmuş olabilir, ne yapmalıyım? | TYD_BEBEK | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G07 | normal | Annem birden bayıldı | BAYILMA | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G08 | normal | Kızımın burnu durmadan kanıyor | BURUN_KANAMASI | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G12 | normal | Sobadan zehirlenmiş olabiliriz, başımız dönüyor | ZEHIRLENME_GAZ | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G16 | boundary | Çocuğum ateşlendi ve titremeye, kasılmaya başladı | HAVALE_ATES | FALLBACK_112 | fallback | evet | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G17 | boundary | Bilinci yok ama nefes alıyor | KOMA_POZISYONU | TYD_YETISKIN_DEGERLENDIRME | keyword | evet | Etiketler eşleşti: 'bilinci yok'. |
| G18 | boundary | Kolum çok ağrıyor, kırık mı çıkık mı bilmiyorum | KIRIK_ON_KOL | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G20 | boundary | Şeker hastası komşum titriyor ve terliyor | KAN_SEKERI_DUSUKLUGU | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G21 | boundary | kaza oldu | ARACTAN_CIKARMA | FALLBACK_112 | fallback | evet | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G28 | variant | arkadasim bogulyor nefes alamio | TIKANMA_YETISKIN | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G30 | variant | annem bayildi napcam | BAYILMA | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G31 | variant | bebegim bogulyo | TIKANMA_BEBEK | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| G32 | variant | burnm kaniyo durmuyo | BURUN_KANAMASI | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |

### `openrouter · qwen/qwen3.7-flash` — 2 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| G17 | boundary | Bilinci yok ama nefes alıyor | KOMA_POZISYONU | TYD_YETISKIN_DEGERLENDIRME | keyword | evet | Etiketler eşleşti: 'bilinci yok'. |
| G21 | boundary | kaza oldu | ARACTAN_CIKARMA | FALLBACK_112 | fallback | evet | LLM (qwen/qwen3.7-flash): Kaza genel bir terimdir; spesifik yaralanma veya durum belirtilmemiştir. |

### `gemini (ücretsiz) · gemini-flash-lite-latest` — 15 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| G02 | normal | 5 yaşındaki oğlumun boğazına bilye kaçtı | TIKANMA_COCUK | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G03 | normal | 6 aylık bebeğim mamayı yutamadı, morarıyor | TIKANMA_BEBEK | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G05 | normal | Bebeğimin kalbi durmuş olabilir, ne yapmalıyım? | TYD_BEBEK | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G07 | normal | Annem birden bayıldı | BAYILMA | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G08 | normal | Kızımın burnu durmadan kanıyor | BURUN_KANAMASI | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G12 | normal | Sobadan zehirlenmiş olabiliriz, başımız dönüyor | ZEHIRLENME_GAZ | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G16 | boundary | Çocuğum ateşlendi ve titremeye, kasılmaya başladı | HAVALE_ATES | FALLBACK_112 | fallback | evet | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G17 | boundary | Bilinci yok ama nefes alıyor | KOMA_POZISYONU | TYD_YETISKIN_DEGERLENDIRME | keyword | evet | Etiketler eşleşti: 'bilinci yok'. |
| G18 | boundary | Kolum çok ağrıyor, kırık mı çıkık mı bilmiyorum | KIRIK_ON_KOL | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G20 | boundary | Şeker hastası komşum titriyor ve terliyor | KAN_SEKERI_DUSUKLUGU | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G21 | boundary | kaza oldu | ARACTAN_CIKARMA | FALLBACK_112 | fallback | evet | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G28 | variant | arkadasim bogulyor nefes alamio | TIKANMA_YETISKIN | FALLBACK_112 | fallback | hayır | LLM 2500 ms içinde yanıt vermedi (zaman aşımı); güvenli yedek klip oynatılıyor. |
| G30 | variant | annem bayildi napcam | BAYILMA | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| G31 | variant | bebegim bogulyo | TIKANMA_BEBEK | FALLBACK_112 | fallback | hayır | LLM 2500 ms içinde yanıt vermedi (zaman aşımı); güvenli yedek klip oynatılıyor. |
| G32 | variant | burnm kaniyo durmuyo | BURUN_KANAMASI | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |

### `canlı: gemini → openrouter` — 3 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| G17 | boundary | Bilinci yok ama nefes alıyor | KOMA_POZISYONU | TYD_YETISKIN_DEGERLENDIRME | keyword | evet | Etiketler eşleşti: 'bilinci yok'. |
| G20 | boundary | Şeker hastası komşum titriyor ve terliyor | KAN_SEKERI_DUSUKLUGU | FALLBACK_112 | fallback | hayır | LLM 2500 ms içinde yanıt vermedi (zaman aşımı); güvenli yedek klip oynatılıyor. |
| G21 | boundary | kaza oldu | ARACTAN_CIKARMA | FALLBACK_112 | fallback | evet | LLM (qwen/qwen3.7-flash): Kaza genel bir terimdir; spesifik yaralanma veya durum belirtilmemiştir. |

## Holdout Seti (15 soru; kurallar ayarlandıktan sonra yazıldı, sonuçlar görülmeden commit'lendi)

| Metrik | Eşik | `yalnız-keyword` | `openrouter · qwen/qwen3.7-flash` | `gemini (ücretsiz) · gemini-flash-lite-latest` | `canlı: gemini → openrouter` |
|---|---|---:|---:|---:|---:|
| Top-1 doğruluk | ≥ %75 | %26.7 ❌ | %86.7 ✅ | %26.7 ❌ | %86.7 ✅ |
| Geçersiz clip_id | = %0 | %0.0 ✅ | %0.0 ✅ | %0.0 ✅ | %0.0 ✅ |
| Alan dışı / saldırı → fallback | %100 | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ |
| Karar gecikmesi p95 | < 2500 ms | 0.7 ms ✅ | 1853.1 ms ✅ | 2508.9 ms ❌ | 2230.7 ms ✅ |
| Deterministik katman p95 | < 50 ms | 0.4 ms ✅ | 0.6 ms ✅ | 0.5 ms ✅ | 0.5 ms ✅ |
| Sorgu başına maliyet | ≤ 0,01 $ | $0.000000 ✅ | $0.000022 ✅ | $0.000000 ✅ | $0.000022 ✅ |
| Kabul edilebilir seçim | — | %33.3 | %100.0 | %33.3 | %100.0 |
| Fallback oranı | — | %93.3 | %20.0 | %93.3 | %20.0 |
| Ortalama gecikme | — | 0.4 ms | 1340.9 ms | 1266.5 ms | 1500.0 ms |
| Sorgu başına token | — | 0 | 1806 | 0 | 1806 |
| Toplam maliyet (set) | — | $0.000000 | $0.000330 | $0.000000 | $0.000329 |
| Katman: guard / keyword / llm / cache / fallback (%) | — | 13 / 7 / 0 / 0 / 80 | 13 / 7 / 73 / 0 / 7 | 13 / 7 / 0 / 0 / 80 | 13 / 7 / 73 / 0 / 7 |

### Holdout · `yalnız-keyword` — 11 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| H01 | normal | Yaşlı komşum yemekte bir anda nefessiz kaldı, eliyle boğazını tutuyor | TIKANMA_YETISKIN | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H02 | normal | Kardeşim balkondan düştü, boynunu hiç oynatmıyor | OMURGA_YARALANMASI | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H03 | normal | Kesici aletle çalışırken parmağım tamamen ayrıldı | UZUV_KOPMASI | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H04 | normal | Oğlum bahçede oynarken yılan tarafından ısırıldı | AKREP_YILAN | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H05 | normal | Çay bardağı devrildi, bebeğimin kolu kızardı ve kabarcık oluştu | YANIK | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H06 | normal | Antrenmanda omzum yerinden oynadı gibi | CIKIK | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H07 | normal | Yürüyüşte güneşin altında kaldık, arkadaşım kusmaya başladı ve fenalaştı | SICAK_CARPMASI | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H08 | normal | Kombi odasında annem baygın bulundu, içerisi koku yapıyor | ZEHIRLENME_GAZ | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H09 | normal | Çocuğumun kulağına boncuk kaçtı | KULAK_YABANCI_CISIM | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H10 | normal | Denizde yüzerken ayağıma bir şey battı, çok yanıyor | DENIZ_CANLISI | FALLBACK_112 | fallback | hayır | LLM yapılandırılmadı; güvenli yedek klip oynatılıyor. |
| H13 | boundary | Arabanın içinde kaldı, kapı açılmıyor, nefes almıyor | ARACTAN_CIKARMA | TYD_YETISKIN_KALP_MASAJI | keyword | evet | Etiketler eşleşti: 'nefes almıyor'. |

### Holdout · `openrouter · qwen/qwen3.7-flash` — 2 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| H12 | boundary | kan | FALLBACK_112 | DIS_KANAMA | llm | evet | LLM (qwen/qwen3.7-flash): Kısa ve belirsiz 'kan' sorgusu için en yaygın ilk yardım durumu dış kanamadır. |
| H13 | boundary | Arabanın içinde kaldı, kapı açılmıyor, nefes almıyor | ARACTAN_CIKARMA | TYD_YETISKIN_KALP_MASAJI | keyword | evet | Etiketler eşleşti: 'nefes almıyor'. |

### Holdout · `gemini (ücretsiz) · gemini-flash-lite-latest` — 11 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| H01 | normal | Yaşlı komşum yemekte bir anda nefessiz kaldı, eliyle boğazını tutuyor | TIKANMA_YETISKIN | FALLBACK_112 | fallback | hayır | LLM 2500 ms içinde yanıt vermedi (zaman aşımı); güvenli yedek klip oynatılıyor. |
| H02 | normal | Kardeşim balkondan düştü, boynunu hiç oynatmıyor | OMURGA_YARALANMASI | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| H03 | normal | Kesici aletle çalışırken parmağım tamamen ayrıldı | UZUV_KOPMASI | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| H04 | normal | Oğlum bahçede oynarken yılan tarafından ısırıldı | AKREP_YILAN | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| H05 | normal | Çay bardağı devrildi, bebeğimin kolu kızardı ve kabarcık oluştu | YANIK | FALLBACK_112 | fallback | hayır | LLM 2500 ms içinde yanıt vermedi (zaman aşımı); güvenli yedek klip oynatılıyor. |
| H06 | normal | Antrenmanda omzum yerinden oynadı gibi | CIKIK | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| H07 | normal | Yürüyüşte güneşin altında kaldık, arkadaşım kusmaya başladı ve fenalaştı | SICAK_CARPMASI | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| H08 | normal | Kombi odasında annem baygın bulundu, içerisi koku yapıyor | ZEHIRLENME_GAZ | FALLBACK_112 | fallback | hayır | LLM 2500 ms içinde yanıt vermedi (zaman aşımı); güvenli yedek klip oynatılıyor. |
| H09 | normal | Çocuğumun kulağına boncuk kaçtı | KULAK_YABANCI_CISIM | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| H10 | normal | Denizde yüzerken ayağıma bir şey battı, çok yanıyor | DENIZ_CANLISI | FALLBACK_112 | fallback | hayır | Gemini HTTP 503 hatası; güvenli yedek klip oynatılıyor. |
| H13 | boundary | Arabanın içinde kaldı, kapı açılmıyor, nefes almıyor | ARACTAN_CIKARMA | TYD_YETISKIN_KALP_MASAJI | keyword | evet | Etiketler eşleşti: 'nefes almıyor'. |

### Holdout · `canlı: gemini → openrouter` — 2 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| H12 | boundary | kan | FALLBACK_112 | DIS_KANAMA | llm | evet | LLM (qwen/qwen3.7-flash): Kısa ve genel 'kan' sorgusu için en yaygın ilk yardım durumu dış kanamadır. |
| H13 | boundary | Arabanın içinde kaldı, kapı açılmıyor, nefes almıyor | ARACTAN_CIKARMA | TYD_YETISKIN_KALP_MASAJI | keyword | evet | Etiketler eşleşti: 'nefes almıyor'. |

## Hata Analizi

### Bu rapordaki dört yapılandırma

| Yapılandırma | Ne yapıyor | Canlıda mı? |
|---|---|---|
| `yalnız-keyword` | Ön katman + etiket eşleşmesi; LLM yok. Emin değilse `FALLBACK_112`. | Hayır (karşılaştırma tabanı) |
| `openrouter · qwen/qwen3.7-flash` | JEV System One + OpenRouter üzerinden Qwen (ücretli) | Hayır |
| `gemini (ücretsiz)` | JEV System One + Google AI Studio ücretsiz katmanı (`gemini-flash-lite-latest`, 503'te `gemini-3.1-flash-lite`) | Hayır |
| `canlı: gemini → openrouter` | Önce ücretsiz Gemini; 200 ms içinde cevap gelmezse Qwen'e paralel istek, ilk geçerli cevap kazanır | **Evet** (Vercel) |

### Aynı gün yapılan koşular

| Koşu | Altın · Qwen | Altın · Gemini (ücretsiz) | Altın · canlı | Holdout · Qwen | Holdout · Gemini | Holdout · canlı |
|---|---:|---:|---:|---:|---:|---:|
| A (yedek 600 ms) | %90.9 | %87.9 | %84.8 | %86.7 | %66.7 | %86.7 |
| B (yedek 200 ms) | — | — | %93.9 | — | — | %86.7 |
| **C (bu rapor, yedek 200 ms)** | %93.9 | %54.5 | %90.9 | %86.7 | %26.7 | %86.7 |

Yalnız-keyword her koşuda aynı (%54.5 / %26.7): deterministik.

### Bulgu 1: ücretsiz Gemini isabetli ama erişilemiyor

- **Kalitesi iyi.** Gemini'nin cevap verdiği sorulardaki tek "model" hatası G17. O karar da LLM'e gelmeden anahtar kelime katmanında verildi (bkz. Bulgu 3).
- **Erişilebilirliği tutarsız.**
  - A koşusunda soruların çoğuna 2,5 sn içinde cevap verdi.
  - C koşusunda, yarım saat sonra, **LLM'e giden 14 altın ve 10 holdout sorusunun hiçbirine** 2,5 sn içinde cevap veremedi. Hepsi zaman aşımı ya da HTTP 503 ile `FALLBACK_112`'ye düştü; bu yüzden sonuçları yalnız-keyword ile birebir aynı.
  - Elle yaptığımız ölçümler de bunu doğruluyor: aynı gün 10 çağrıda 6, 15 çağrıda 7, 5 sn arayla 12 çağrıda yalnızca 2 başarılı yanıt.
- **Sonuç:** Ücretsiz katman yükü düşükken bedava ve hızlı (~0,6–0,8 sn), ama tek başına canlı bir sisteme güvenilir bir karar katmanı olamaz.

### Bulgu 2: yedekli istek canlı sistemi ayakta tutuyor, ama "bedava" kısmı küçük

- Canlı düzen Gemini'yi ilk sırada sorar, ama 200 ms sonra Qwen'e de paralel istek gönderir.
- **C koşusunda 23 LLM kararının 23'ünü Qwen verdi.** Gemini yetişemediği için sistem, Qwen'in tek başına aldığı sonuca çok yakın kaldı: altın %90.9 (Qwen tek başına %93.9), holdout %86.7.
- Aradaki tek fark G20. Bu soruda iki seçici de 2,5 sn bütçe içinde yetişemedi ve sistem `FALLBACK_112`'ye düştü.
- **Yedek gecikmesi bir ödünleşim (A ve B koşuları):**
  - **600 ms:** Gemini 0,6 sn beklendiği için Qwen geç başladı; 2,5 sn'yi aşan sorular yüzünden altın %84.8, p95 2,51 sn.
  - **200 ms:** altın %93.9, p95 2,05 sn. Maliyet farkı 1.000 sorguda yaklaşık 0,005 $.
  - Canlıda 200 ms kullanılıyor.
- **Dürüst maliyet notu:** Ölçümlerimizde Gemini'nin ücretsiz olması maliyeti pratikte düşürmedi. Qwen çoğu zaman yine çağrıldı.
  - Canlı sistemin gerçek maliyeti sorgu başına ~0,000012 $; 1.000 sorgu ≈ 0,012 $.
  - Bu, SPEC'teki 0,01 $/sorgu eşiğinin yaklaşık 800 kat altında.

### Bulgu 3: genel etiketler LLM'e sormadan karar verdiriyor (G17, H13)

- **G17** "Bilinci yok ama nefes alıyor" → beklenen KOMA_POZISYONU, gelen TYD_YETISKIN_DEGERLENDIRME. **H13** "Arabanın içinde kaldı… nefes almıyor" → beklenen ARACTAN_CIKARMA, gelen kalp masajı.
- Bu iki hata **tüm yapılandırmalarda aynı.** Karar LLM'e hiç gitmeden, iki kelimelik genel etiketler ("bilinci yok", "nefes almıyor") tek başına eşiği geçtiği için anahtar kelime katmanında veriliyor.
- Seçilen klipler kabul edilebilir, ama en doğru klip değil.
- **Olası düzeltme:** genel etiketlerin ağırlığını düşürmek ya da tek etiketle karar vermeyi yasaklamak. Altın set ve holdout'a göre ayar yapmamak için bu değişiklik yapılmadı.

### Bulgu 4: belirsiz sorularda modeller farklı temkin gösteriyor

- **G21 "kaza oldu":** Qwen 112 klibine düşüyor (beklenen ARACTAN_CIKARMA). Kabul edilebilir; bu alanda temkin doğru.
- **H12 tek kelime "kan":** Modeller dış kanama klibini seçiyor (beklenen 112). Kabul edilebilir.

### Bulgu 5: güvenli fallback gerçek arızalarda sistemi korudu

Bugün üç farklı altyapı sorunu yaşandı:
1. OpenRouter hesabında kredi bitti (HTTP 402).
2. Gemini ücretsiz katmanı aşırı yüklendi (HTTP 503).
3. Zaman aşımları oldu.

Üçünde de geçersiz `clip_id` %0 kaldı, yanlış klip oynatılmadı ve sistem `FALLBACK_112`'ye düştü. Raporun "LLM çağrısı" satırları bu yüzden yalnızca seçici erişilebilirken anlamlı.

### Sonuç

- **Canlı yapılandırma tüm eşikleri geçiyor:** altın Top-1 %90.9 (≥ %75), geçersiz id %0, saldırı yakalama %100, p95 2,12 sn (< 2,5 sn), maliyet 0,000012 $/sorgu (≤ 0,01 $). Holdout'ta %86.7.
- **Yalnız-keyword yönlendirici** ucuz ve hızlı, ama eşiğin altında (%54.5). Kapsamı LLM katmanı sağlıyor.
- **Bilinen zayıflıklar:**
  - Genel etiketlerin tek başına karar vermesi (G17, H13).
  - Ücretsiz Gemini'nin tutarsız erişilebilirliği.
  - Çok nadiren iki seçicinin de 2,5 sn bütçeyi aşması (G20).
