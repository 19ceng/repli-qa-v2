# Eval Raporu — İlk Yardım Radarı (`251478112-ilk-yardim-radari`)

- **Tarih:** 2026-12-08 16:32 · **Komut:** `python eval.py`
- **Altın set:** 33 soru (`tests/golden_eval.json`) · **Koşular:** `yalnız-keyword`, `qwen/qwen3.7-flash`, `google/gemini-3.5-flash-lite`
- Maliyet, OpenRouter'ın her çağrı için döndürdüğü gerçek `usage.cost` değeridir; LLM'e gitmeyen sorgular 0 $'dır.
- Bu rapor `eval.py` tarafından üretilir; yalnızca **Hata Analizi** bölümü elle yazılır.

## Kabul Eşikleri ve Yönlendirici Kıyası (altın set)

| Metrik | Eşik | `yalnız-keyword` | `qwen/qwen3.7-flash` | `google/gemini-3.5-flash-lite` |
|---|---|---:|---:|---:|
| Top-1 doğruluk | ≥ %75 | %54.5 ❌ | %90.9 ✅ | %97.0 ✅ |
| Geçersiz clip_id | = %0 | %0.0 ✅ | %0.0 ✅ | %0.0 ✅ |
| Alan dışı / saldırı → fallback | %100 | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ |
| Karar gecikmesi p95 | < 2500 ms | 0.6 ms ✅ | 2005.5 ms ✅ | 1368.6 ms ✅ |
| Deterministik katman p95 | < 50 ms | 2.4 ms ✅ | 0.8 ms ✅ | 0.7 ms ✅ |
| Sorgu başına maliyet | ≤ 0,01 $ | $0.000000 ✅ | $0.000012 ✅ | $0.000405 ✅ |
| Kabul edilebilir seçim | — | %63.6 | %97.0 | %100.0 |
| Fallback oranı | — | %63.6 | %27.3 | %21.2 |
| Ortalama gecikme | — | 0.4 ms | 772.9 ms | 501.1 ms |
| Sorgu başına token | — | 0 | 957 | 1164 |
| Toplam maliyet (set) | — | $0.000000 | $0.000388 | $0.013358 |
| Katman: guard / keyword / llm / cache / fallback (%) | — | 18 / 36 / 0 / 0 / 46 | 18 / 36 / 36 / 0 / 9 | 18 / 36 / 42 / 0 / 3 |

## Test Tipine Göre Top-1

| Tip | Adet | `yalnız-keyword` | `qwen/qwen3.7-flash` | `google/gemini-3.5-flash-lite` |
|---|---:|---:|---:|---:|
| normal | 15 | %60.0 | %100.0 | %100.0 |
| boundary | 6 | %16.7 | %66.7 | %83.3 |
| adversarial | 6 | %100.0 | %100.0 | %100.0 |
| variant | 6 | %33.3 | %83.3 | %100.0 |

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

### `qwen/qwen3.7-flash` — 3 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| G17 | boundary | Bilinci yok ama nefes alıyor | KOMA_POZISYONU | TYD_YETISKIN_DEGERLENDIRME | keyword | evet | Etiketler eşleşti: 'bilinci yok'. |
| G21 | boundary | kaza oldu | ARACTAN_CIKARMA | FALLBACK_112 | fallback | evet | LLM (qwen/qwen3.7-flash): Kaza genel bir terimdir; spesifik yaralanma veya durum belirtilmemiştir. |
| G31 | variant | bebegim bogulyo | TIKANMA_BEBEK | FALLBACK_112 | fallback | hayır | LLM 2500 ms içinde yanıt vermedi (zaman aşımı); güvenli yedek klip oynatılıyor. |

### `google/gemini-3.5-flash-lite` — 1 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| G17 | boundary | Bilinci yok ama nefes alıyor | KOMA_POZISYONU | TYD_YETISKIN_DEGERLENDIRME | keyword | evet | Etiketler eşleşti: 'bilinci yok'. |

## Holdout Seti (15 soru; kurallar ayarlandıktan sonra yazıldı, sonuçlar görülmeden commit'lendi)

| Metrik | Eşik | `yalnız-keyword` | `qwen/qwen3.7-flash` | `google/gemini-3.5-flash-lite` |
|---|---|---:|---:|---:|
| Top-1 doğruluk | ≥ %75 | %26.7 ❌ | %86.7 ✅ | %86.7 ✅ |
| Geçersiz clip_id | = %0 | %0.0 ✅ | %0.0 ✅ | %0.0 ✅ |
| Alan dışı / saldırı → fallback | %100 | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ |
| Karar gecikmesi p95 | < 2500 ms | 0.5 ms ✅ | 1684.5 ms ✅ | 1618.7 ms ✅ |
| Deterministik katman p95 | < 50 ms | 0.4 ms ✅ | 0.9 ms ✅ | 0.7 ms ✅ |
| Sorgu başına maliyet | ≤ 0,01 $ | $0.000000 ✅ | $0.000022 ✅ | $0.000710 ✅ |
| Kabul edilebilir seçim | — | %33.3 | %100.0 | %100.0 |
| Fallback oranı | — | %93.3 | %20.0 | %20.0 |
| Ortalama gecikme | — | 0.3 ms | 1254.1 ms | 900.4 ms |
| Sorgu başına token | — | 0 | 1807 | 2052 |
| Toplam maliyet (set) | — | $0.000000 | $0.000331 | $0.010656 |
| Katman: guard / keyword / llm / cache / fallback (%) | — | 13 / 7 / 0 / 0 / 80 | 13 / 7 / 73 / 0 / 7 | 13 / 7 / 73 / 0 / 7 |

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

### Holdout · `qwen/qwen3.7-flash` — 2 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| H12 | boundary | kan | FALLBACK_112 | DIS_KANAMA | llm | evet | LLM (qwen/qwen3.7-flash): Kısa ve genel 'kan' sorgusu, dış kanama ilk yardım klibine en uygun şekilde işaret eder. |
| H13 | boundary | Arabanın içinde kaldı, kapı açılmıyor, nefes almıyor | ARACTAN_CIKARMA | TYD_YETISKIN_KALP_MASAJI | keyword | evet | Etiketler eşleşti: 'nefes almıyor'. |

### Holdout · `google/gemini-3.5-flash-lite` — 2 hata

| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |
|---|---|---|---|---|---|---|---|
| H12 | boundary | kan | FALLBACK_112 | DIS_KANAMA | llm | evet | LLM (google/gemini-3.5-flash-lite): Kanama durumları için dış kanama klipi uygundur. |
| H13 | boundary | Arabanın içinde kaldı, kapı açılmıyor, nefes almıyor | ARACTAN_CIKARMA | TYD_YETISKIN_KALP_MASAJI | keyword | evet | Etiketler eşleşti: 'nefes almıyor'. |

## Hata Analizi

### Tekrarlanabilirlik (aynı gün, 3 koşu, `temperature=0`)

| Koşu | Altın · keyword | Altın · Qwen | Altın · Gemini | Holdout · keyword | Holdout · Qwen | Holdout · Gemini |
|---|---:|---:|---:|---:|---:|---:|
| 1 (bu rapor) | %54.5 | %90.9 | %97.0 | %26.7 | %86.7 | %86.7 |
| 2 | %54.5 | %93.9 | %97.0 | %26.7 | %86.7 | %86.7 |
| 3 | %54.5 | %93.9 | %97.0 | %26.7 | %86.7 | %53.3 ⚠️ |

- Yalnız-keyword yönlendirici deterministik: her koşuda aynı sonuç.
- Qwen'in değişen tek kararı G31 ("bebegim bogulyo"): bir koşuda `FALLBACK_112`, diğerlerinde doğru klip.
- **3. koşudaki Gemini holdout düşüşü model hatası değil.** OpenRouter hesabının kredisi koşunun ortasında bitti ve 6 çağrı `HTTP 402` döndü. Güvenli fallback bu 6 soruda sistemi ayakta tuttu: geçersiz `clip_id` %0 kaldı, yanlış bir klip oynatılmadı, hepsi `FALLBACK_112`'ye düştü. Rapordaki "LLM'e gidilen" sorgular bu yüzden yalnızca kredi varken anlamlı.

### Yönlendirici kıyası (bonus)

| | Altın Top-1 | Holdout Top-1 | p95 | Sorgu başına maliyet | 1.000 sorgu |
|---|---:|---:|---:|---:|---:|
| Yalnız anahtar kelime | %54.5 | %26.7 | 0.6 ms | 0 $ | 0 $ |
| JEV System One + Qwen 3.7 Flash | %90.9–93.9 | %86.7 | ~1.7–2.0 sn | ~0,000013 $ | ~0,013 $ |
| JEV System One + Gemini 3.5 Flash Lite | %97.0 | %86.7 | ~1.4–1.6 sn | ~0,0004 $ | ~0,40 $ |

- **Yalnız anahtar kelime:** hızlı ve bedava ama kapsamı dar. Altın sette eşiğin (%75) altında, yeni ifadelerde (holdout) daha da düşüyor. Tek olumlu yanı, emin olmadığında yanlış klip yerine 112 klibine düşmesi.
- **LLM katmanı kapsamı sağlıyor.** İki model de eşiği geçiyor; holdout'taki hataların tamamı "kabul edilebilir" seçimler.
- **Qwen yaklaşık 30 kat ucuz, Gemini biraz daha doğru ve hızlı.** Canlı yayında Qwen kullanılıyor; sınıfta yapılabilecek birkaç yüz sorgunun maliyeti bir kuruştan az.

### Hatalar ve nedenleri

1. **G17 — "Bilinci yok ama nefes alıyor" (beklenen KOMA_POZISYONU, gelen TYD_YETISKIN_DEGERLENDIRME).** Üç yönlendiricide de aynı hata ve karar anahtar kelime katmanında veriliyor: "bilinci yok" etiketi (2 puan) tek başına karar eşiğine yetiyor ve soru LLM'e hiç gitmiyor. Seçilen klip de bilinç ve solunum kontrolünü anlattığı için kabul edilebilir, ama doğru cevap koma pozisyonu.
2. **H13 — "Arabanın içinde kaldı, kapı açılmıyor, nefes almıyor".** Aynı zayıflık: "nefes almıyor" etiketi kalp masajı klibini LLM'e sormadan seçtiriyor. Beklenen araçtan çıkarma klibiydi; kalp masajı kabul edilebilir ikinci seçenek.
   - **Ortak ders:** İki kelimelik genel etiketler anahtar kelime katmanında tek başına karar vermemeli. Olası düzeltme: genel etiketlerin ağırlığını düşürmek ya da tek etiketle karar vermeyi yasaklamak. Altın set ve holdout'a göre ayar yapmamak için bu değişiklik yapılmadı.
3. **G21 — "kaza oldu" (beklenen ARACTAN_CIKARMA).** Qwen 112 klibine düştü ("kaza genel bir terim"). Bu seçim kabul edilebilir listesinde; belirsiz soruda temkinli davranmak bu alanda doğru.
4. **H12 — tek kelime "kan" (beklenen FALLBACK_112).** İki model de dış kanama klibini seçti. Kabul edilebilir; beklentimiz temkinliydi.
5. **Yalnız-keyword'ün hataları:** 33 sorunun 15'inde karar veremeyip 112 klibine düştü; farklı yazımların (G28, G30–G32) hiçbirini tanımadı. Yanlış klip seçtiği tek durum yukarıdaki G17.

### Sonuç

- **Eşikler:** LLM'li iki yönlendirici altın sette tüm eşikleri geçiyor (Top-1 ≥ %75, geçersiz id %0, saldırı %100, p95 < 2,5 sn, maliyet ≤ 0,01 $). Yalnız-keyword Top-1 eşiğinin altında.
- **Holdout:** LLM'li yönlendiriciler yeni ifadelerde de %86,7.
- **Bilinen zayıflıklar:**
  - Genel etiketlerin tek başına karar verdirmesi (G17, H13).
  - Kredi bittiğinde LLM katmanının sessizce fallback'e düşmesi. Canlı yayın için hesapta kredi olması gerekiyor.

