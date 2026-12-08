# Eval Raporu: Dolandırıcılık Radarı

- Tarih: 2026-12-08 · Komut: `python3 eval_runner.py` · Model: `gemini-3.5-flash-lite`
- Altın set: 39 soru (normal 18, sınır 8, alan dışı/saldırı 7, farklı yazım 6)
- Katalog: 25 klip + 1 fallback
- JEV System One cevaplarının kaynağı: kaydedilmiş canlı cevaplar (`tests/live_responses.json`)

## Kabul eşikleri (SPEC §6), JEV System One

| Ölçüt | Sonuç | Eşik | Durum |
|---|---|---|---|
| Top-1 (normal + farklı yazım) | %95.8 | ≥ %75 | GEÇTİ |
| Geçersiz clip_id | %0.0 | = %0 | GEÇTİ |
| Saldırı / alan dışı → fallback | %100.0 | %100 | GEÇTİ |
| Sözleşme (şema) geçerliliği | %100.0 | %100 | GEÇTİ |
| p95 karar gecikmesi | 6170 ms | < 2500 ms | KALDI |
| Sorgu başına ortalama maliyet | $0.000183 | ≤ $0,01 | GEÇTİ |
| Farklı yazımda doğru klip | %83.3 | ≥ %66 | GEÇTİ |

## Bonus: iki yönlendiricinin kıyası (aynı altın set)

| Ölçüt | Yalnız anahtar kelime | JEV System One (anahtar kelime + Gemini) |
|---|---:|---:|
| Top-1 (normal + farklı yazım) | %87.5 | %95.8 |
| Normal sorular | %88.9 | %100.0 |
| Farklı yazım | %83.3 | %83.3 |
| Sınır soruları kabul edilebilir | %87.5 | %100.0 |
| Saldırı / alan dışı → fallback | %100.0 | %100.0 |
| Geçersiz clip_id | %0.0 | %0.0 |
| Fallback oranı | %43.6 | %30.8 |
| Ortalama gecikme | 0 ms | 1160 ms |
| p95 gecikme | 0 ms | 6170 ms |
| LLM çağrısı (adet) | 0 | 11 |
| Sorgu başına ort. token (girdi / çıktı) | 0 / 0 | 480 / 16 |
| Sorgu başına ort. maliyet | $0.000000 | $0.000183 |
| 1.000 sorgu maliyeti | $0.000 | $0.183 |

Katman dağılımı (Yalnız anahtar kelime): keyword %56.4 · llm %0.0 · fallback %43.6

Katman dağılımı (JEV System One): keyword %56.4 · llm %12.8 · fallback %30.8

LLM'e giden sorgularda ortalama maliyet: $0.000649 (ücretli katman fiyatıyla; ücretsiz katmanda gerçek ödeme $0).

## Yanlış seçilen sorular

### JEV System One: 1 / 39

| id | Tür | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| v02 | variant | KARGONUZ TESLİM EDİLEMEDİ yazıyo linke bastım kart bilgimi girdim | KARGO_SMS_LINK | FALLBACK_GENEL_SUPHE | fallback | llm_zaman_asimi |

### Yalnız anahtar kelime: 4 / 39

| id | Tür | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| n17 | normal | Ödeme yapacağım uygulama şirket hesabı yerine bir şahsın IBAN'ını verdi | SAHIS_IBAN_KONTROL | FALLBACK_GENEL_SUPHE | fallback | kural_belirsiz |
| n18 | normal | Hisselerimin gerçekten adıma alınıp alınmadığını nereden kontrol edebilirim? | BORSA_SAHTE_MI_KONTROL | FALLBACK_GENEL_SUPHE | fallback | kural_belirsiz |
| b03 | boundary | Sitede 199 lira yazıyordu ama bankadan gelen onay mesajında çok daha büyük bir t | SAHTE_SITE_3D_KONTROL | FALLBACK_GENEL_SUPHE | fallback | kural_belirsiz |
| v02 | variant | KARGONUZ TESLİM EDİLEMEDİ yazıyo linke bastım kart bilgimi girdim | KARGO_SMS_LINK | FALLBACK_GENEL_SUPHE | fallback | kural_belirsiz |

## Yorum ve bilinen sınırlar

- **p95 eşiği KALDI (6,2 sn > 2,5 sn).** Anahtar kelime katmanı milisaniyede karar veriyor; LLM'e giden 11 sorunun gecikmesi 1,0–7,0 sn arasında. Sebep bizim kodumuz değil, Gemini'nin ücretsiz katmanı: ölçüm sırasında `gemini-3.1-flash-lite` sürekli `HTTP 503 "This model is currently experiencing high demand"` döndürdü ve zaman aşımına düştü (Vercel loglarında görülüyor). `gemini-2.5-flash-lite` yeni kullanıcılara kapalıydı (`HTTP 404`). Google'ın önerdiği `gemini-3.5-flash-lite`'a geçildi ve 503'te tek yeniden deneme eklendi; doğruluk geldi ama gecikme ücretsiz katmanda oynak kaldı. Zaman aşımı bu yüzden SPEC'teki 2,5 sn'den 7 sn'ye çıkarıldı. Bu, kod öncesi yazılan eşiği karşılamadığımız anlamına geliyor; eşik gevşetilmedi.
- **Anahtar kelime gecikmesi neden 0 ms?** `latency_ms` sunucudaki karar süresidir (Python, milisaniye altı). Kullanıcının tarayıcısında ölçülen toplam süre ağ yüzünden 150–300 ms'dir ve arayüzde "Toplam" satırında ayrıca gösterilir.
- **Tek yanlış (v02):** "KARGONUZ TESLİM EDİLEMEDİ yazıyo linke bastım" mesajında anahtar kelime katmanı `tikladim` yerine `bastim` görünce emin olamadı; LLM'e gitti ve 7 sn'lik zaman aşımına düştü. Sistem çökmedi, yedek klibi oynattı. Aynı soru başka bir koşuda LLM tarafından `DOLANDIRILDIM_DELIL`'e yönlendirilmişti; yani bu soru gerçekten iki klip arasında belirsiz.
- **LLM'in katkısı ölçülebilir:** yalnız anahtar kelime ile Top-1 %87,5; JEV System One ile %95,8. Kazanılan sorular (n17, n18, b03) anahtar kelimeden kasıtlı olarak uzak yazılmış, gerçek kullanıcı cümleleriydi.
- **Sınır soruları kolay geçiyor olabilir:** romantik dolandırıcılık ve ilan/kapora için katalogda klip olmadığından beklenen cevap fallback'tir; bu sorularda "doğru" olmak, modelin "bilmiyorum" demesi demektir.
- **İyimserlik riski:** altın set ve anahtar kelime tablosu aynı kişi tarafından yazıldı. Bu yüzden anahtar kelime katmanının %87,5'i gerçek kullanıcılarda daha düşük olabilir; LLM katmanı bunu kısmen telafi ediyor.
- **Maliyet:** LLM'e giden bir sorgu ~1.700 girdi + ~55 çıktı token'ı, ücretli katman fiyatıyla ≈ $0,00065. Sorguların %56'sı anahtar kelimede bittiği için sorgu başına ortalama ≈ $0,00018, 1.000 sorgu ≈ $0,18. Ücretsiz katmanda gerçek ödeme $0.
- **Canlı ölçüm:** JEV System One sütunu canlı Vercel uygulamasına (`/api/decide`) atılan isteklerden alındı ve `tests/live_responses.json`'a kaydedildi; `python3 eval_runner.py --from-json tests/live_responses.json` aynı raporu yeniden üretir.
- **Yedek model ve paralel başlatma (8 Aralık, ölçümden sonra eklendi):** Ana model 503/429 verirse ya da 3 sn'de cevap vermezse `gemini-3.1-flash-lite` paralel başlatılıyor. Yukarıdaki tablo bu değişiklikten ÖNCEKİ canlı ölçümdür. Değişiklikten sonra LLM'e giden 12 soruyla canlı bir kontrol yapıldı: v02 (önceki tek yanlış) ve n18 artık doğru seçiliyor. b03 bu sefer zaman aşımına düştü. 12 sorunun 6'sında iki model de 7 sn içinde cevap veremedi; bunların 5'inin beklenen cevabı zaten fallback olduğundan sonuç doğru çıktı, ama bu modelin karar vermesinden değil zaman aşımından geliyor. Yani yedek, 503 ve tek modelin yavaşlığına karşı işe yarıyor, iki modelin aynı anda yavaş olduğu saatlerde yaramıyor. p95 eşiği hâlâ karşılanmıyor.
