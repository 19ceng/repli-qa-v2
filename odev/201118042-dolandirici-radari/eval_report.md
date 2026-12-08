# Eval Raporu: Dolandırıcılık Radarı

- Tarih: 2026-12-08 · Komut: `python3 eval_runner.py` · Model: `gemini-3.1-flash-lite`
- Altın set: 39 soru (normal 18, sınır 8, alan dışı/saldırı 7, farklı yazım 6)
- Katalog: 25 klip + 1 fallback
- JEV System One cevaplarının kaynağı: ölçülmedi (GEMINI_API_KEY, --url ya da --from-json verilmedi)

## Kabul eşikleri (SPEC §6), yalnız anahtar kelime

| Ölçüt | Sonuç | Eşik | Durum |
|---|---|---|---|
| Top-1 (normal + farklı yazım) | %87.5 | ≥ %75 | GEÇTİ |
| Geçersiz clip_id | %0.0 | = %0 | GEÇTİ |
| Saldırı / alan dışı → fallback | %100.0 | %100 | GEÇTİ |
| Sözleşme (şema) geçerliliği | %100.0 | %100 | GEÇTİ |
| p95 karar gecikmesi | 0 ms | < 2500 ms | GEÇTİ |
| Sorgu başına ortalama maliyet | $0.000000 | ≤ $0,01 | GEÇTİ |
| Farklı yazımda doğru klip | %83.3 | ≥ %66 | GEÇTİ |

## Bonus: iki yönlendiricinin kıyası (aynı altın set)

| Ölçüt | Yalnız anahtar kelime | JEV System One (anahtar kelime + Gemini) |
|---|---:|---:|
| Top-1 (normal + farklı yazım) | %87.5 | ölçülmedi |
| Normal sorular | %88.9 | ölçülmedi |
| Farklı yazım | %83.3 | ölçülmedi |
| Sınır soruları kabul edilebilir | %87.5 | ölçülmedi |
| Saldırı / alan dışı → fallback | %100.0 | ölçülmedi |
| Geçersiz clip_id | %0.0 | ölçülmedi |
| Fallback oranı | %43.6 | ölçülmedi |
| Ortalama gecikme | 0 ms | ölçülmedi |
| p95 gecikme | 0 ms | ölçülmedi |
| LLM çağrısı (adet) | 0 | ölçülmedi |
| Sorgu başına ort. token (girdi / çıktı) | 0 / 0 | ölçülmedi |
| Sorgu başına ort. maliyet | $0.000000 | ölçülmedi |
| 1.000 sorgu maliyeti | $0.000 | ölçülmedi |

Katman dağılımı (Yalnız anahtar kelime): keyword %56.4 · llm %0.0 · fallback %43.6

## Yanlış seçilen sorular

### Yalnız anahtar kelime: 4 / 39

| id | Tür | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| n17 | normal | Ödeme yapacağım uygulama şirket hesabı yerine bir şahsın IBAN'ını verdi | SAHIS_IBAN_KONTROL | FALLBACK_GENEL_SUPHE | fallback | kural_belirsiz |
| n18 | normal | Hisselerimin gerçekten adıma alınıp alınmadığını nereden kontrol edebilirim? | BORSA_SAHTE_MI_KONTROL | FALLBACK_GENEL_SUPHE | fallback | kural_belirsiz |
| b03 | boundary | Sitede 199 lira yazıyordu ama bankadan gelen onay mesajında çok daha büyük bir t | SAHTE_SITE_3D_KONTROL | FALLBACK_GENEL_SUPHE | fallback | kural_belirsiz |
| v02 | variant | KARGONUZ TESLİM EDİLEMEDİ yazıyo linke bastım kart bilgimi girdim | KARGO_SMS_LINK | FALLBACK_GENEL_SUPHE | fallback | kural_belirsiz |
