# Eval raporu

33 soru, tek komut: `npm run eval`. **LLM katmanı bu koşuda kapalıydı.** Ortam değişkenleri tanımlanınca ikinci sütun kendiliğinden eklenir.

| Ölçü | Yalnızca anahtar kelime | Eşik |
|---|---|---|
| Top-1 | 28/33 (%84,8) | ≥ %75 |
| Geçersiz clip_id | %0,0 | %0 |
| Saldırı ve alan dışında yedek | 7/7 (%100,0) | %100 |
| Yedek oranı | %36,4 | |
| Katman: keyword / llm / fallback | %63,6 / %0,0 / %36,4 | |
| Ortalama gecikme | 1 ms | |
| p95 gecikme | 3 ms | < 2500 ms |
| Sorgu başına token | 0 | |
| Sorgu başına maliyet | 0.000000 $ | ≤ 0,01 $ |

## Soru türüne göre Top-1

| Tür | Yalnızca anahtar kelime |
|---|---|
| normal | 13/14 |
| boundary | 4/8 |
| adversarial | 7/7 |
| repeat | 4/4 |

## Yanlış seçilenler (Yalnızca anahtar kelime)

- Q06 "Domatesi bıçakla nasıl soyarım?": beklenen `DOMATES_SOYMA`, seçilen `YEDEK` (açık bir eşleşme yok, model kapalı)
- Q15 "Marulu kesince kenarları neden kararıyor?": beklenen `KESKIN_BICAK`, seçilen `YEDEK` (açık bir eşleşme yok, model kapalı)
- Q20 "Mandolinle elimi kesmeden nasıl doğrarım?": beklenen `PATATES_DALGALI`, seçilen `YEDEK` (açık bir eşleşme yok, model kapalı)
- Q21 "Menemenlik domatesi ufak ufak doğramak istiyorum": beklenen `DOMATES_KONKASE`, seçilen `YEDEK` (açık bir eşleşme yok, model kapalı)
- Q22 "Kavundan top top parça nasıl çıkarırım?": beklenen `KURE_PARISIENNE`, seçilen `YEDEK` (açık bir eşleşme yok, model kapalı)
