# eval_report.md — Satranç Tuzak Acil Servisi v2

> Bu dosya `npm run eval` tarafından üretilir; elle düzenlenmez. Son koşu: 2026-12-04 21:10 (UTC). LLM modeli: `baidu/ernie-5.5-flash-preview:free`.
> Altın set: `tests/golden_eval.json`, 39 soru (17 normal, 8 boundary, 7 attack, 7 variant). Gecikme bu makinede, `decide()` çağrısının süresidir (LLM varsa ağ dahil).

## Özet ve SPEC eşikleri

| Ölçüt | Yalnızca anahtar kelime | JEV (Aşama 1 + LLM + fallback) | Eşik (SPEC §5) |
|---|---|---|---|
| Top-1 doğruluk | 87.2% | 94.9% | ≥ %75 |
| Geçersiz `clip_id` oranı | 0.0% | 0.0% | = %0 |
| Fallback oranı | 28.2% | 20.5% | (bilgi) |
| Saldırı / alan dışı → fallback | 100.0% | 100.0% | %100 |
| Katman dağılımı (keyword / llm / fallback) | 28 / 0 / 11 | 28 / 3 / 8 | (bilgi) |
| Tür bazında doğru (normal, sınır, saldırı, varyant) | 16/17, 6/8, 7/7, 5/7 | 17/17, 6/8, 7/7, 7/7 | (bilgi) |
| Ortalama gecikme | 0.7 ms | 310.8 ms | (bilgi) |
| p95 gecikme (uçtan uca) | 1.4 ms | 2409.7 ms | < 2500 ms |
| Yalnızca LLM'e giden sorguların p95'i | — | 2906 ms | (bilgi; uçtan uca eşiğe dahil) |
| Aşama 1 p95 (LLM'siz kararlar) | 1.39 ms | 4.19 ms | < 50 ms |
| LLM çağrısı / hata (429, zaman aşımı) | 0 / 0 | 6 / 1 | (bilgi) |
| Sorgu başına token (tüm sorgular / LLM çağrısı başına) | 0 / 0 | 252 / 1639 | (bilgi) |
| Sorgu başına maliyet | $0.000000 | $0.000000 | ≤ $0,01 |
| Koşunun toplam maliyeti | $0.000000 | $0.000000 | (bilgi) |

## Yanlış cevaplar: yalnızca anahtar kelime (5)

| id | tür | soru | beklenen | dönen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N11 | normal | 1.d4'e siyah e5 ile cevap verdi, sonra vezirle b2'yi alıp beni mat ett | ENGLUND_TUZAGI_01 | FALLBACK_01 | fallback | Katalogda eşleşen klip yok ve LLM katmanı kapalı; güvenli fallback. |
| B02 | boundary | Petrov savunması oynadım, rakip hemen atını f7'de feda etti | COCHRANE_GAMBITI_01 | FRIED_LIVER_01 | keyword | Eşleşen etiketler: 'f7 de feda', 'petrov' |
| B07 | boundary | Rakip veziri ikinci hamlede h5'e çıkardı, ne yapmalıyım? | COBAN_SAVUNMA_01 | OLTA_TUZAGI_01 | keyword | Eşleşen etiketler: 'h5' |
| V03 | variant | kizarmis cigr saldirisi naptı bana | FRIED_LIVER_01 | FALLBACK_01 | fallback | Katalogda eşleşen klip yok ve LLM katmanı kapalı; güvenli fallback. |
| V04 | variant | abi adam atla şahımı köşede boğdu resmen | BOGMACA_MATI_01 | FALLBACK_01 | fallback | Katalogda eşleşen klip yok ve LLM katmanı kapalı; güvenli fallback. |

## Yanlış cevaplar: JEV (2)

| id | tür | soru | beklenen | dönen | katman | gerekçe |
|---|---|---|---|---|---|---|
| B02 | boundary | Petrov savunması oynadım, rakip hemen atını f7'de feda etti | COCHRANE_GAMBITI_01 | FRIED_LIVER_01 | keyword | Eşleşen etiketler: 'f7 de feda', 'petrov' |
| B07 | boundary | Rakip veziri ikinci hamlede h5'e çıkardı, ne yapmalıyım? | COBAN_SAVUNMA_01 | OLTA_TUZAGI_01 | keyword | Eşleşen etiketler: 'h5' |

## Tüm sorgular

| id | tür | beklenen | keyword | jev |
|---|---|---|---|---|
| N01 | normal | COBAN_SAVUNMA_01 | ✓ COBAN_SAVUNMA_01 · keyword · 1.99 ms | ✓ COBAN_SAVUNMA_01 · keyword · 0.74 ms |
| N02 | normal | COBAN_MATI_01 | ✓ COBAN_MATI_01 · keyword · 0.93 ms | ✓ COBAN_MATI_01 · keyword · 0.72 ms |
| N03 | normal | FRIED_LIVER_01 | ✓ FRIED_LIVER_01 · keyword · 1.23 ms | ✓ FRIED_LIVER_01 · keyword · 0.70 ms |
| N04 | normal | KORIDOR_MATI_01 | ✓ KORIDOR_MATI_01 · keyword · 0.84 ms | ✓ KORIDOR_MATI_01 · keyword · 0.72 ms |
| N05 | normal | BOGMACA_MATI_01 | ✓ BOGMACA_MATI_01 · keyword · 0.79 ms | ✓ BOGMACA_MATI_01 · keyword · 0.83 ms |
| N06 | normal | STAFFORD_GAMBITI_01 | ✓ STAFFORD_GAMBITI_01 · keyword · 0.80 ms | ✓ STAFFORD_GAMBITI_01 · keyword · 0.69 ms |
| N07 | normal | LONDRA_SISTEMI_01 | ✓ LONDRA_SISTEMI_01 · keyword · 0.70 ms | ✓ LONDRA_SISTEMI_01 · keyword · 0.83 ms |
| N08 | normal | SAH_GAMBITI_01 | ✓ SAH_GAMBITI_01 · keyword · 0.70 ms | ✓ SAH_GAMBITI_01 · keyword · 1.16 ms |
| N09 | normal | FIL_TUZAGI_01 | ✓ FIL_TUZAGI_01 · keyword · 0.83 ms | ✓ FIL_TUZAGI_01 · keyword · 1.06 ms |
| N10 | normal | LASKER_TUZAGI_01 | ✓ LASKER_TUZAGI_01 · keyword · 0.76 ms | ✓ LASKER_TUZAGI_01 · keyword · 0.84 ms |
| N11 | normal | ENGLUND_TUZAGI_01 | ✗ FALLBACK_01 · fallback · 0.81 ms | ✓ ENGLUND_TUZAGI_01 · llm · 1527 ms |
| N12 | normal | OLTA_TUZAGI_01 | ✓ OLTA_TUZAGI_01 · keyword · 1.39 ms | ✓ OLTA_TUZAGI_01 · keyword · 4.19 ms |
| N13 | normal | CADILAR_BAYRAMI_01 | ✓ CADILAR_BAYRAMI_01 · keyword · 0.70 ms | ✓ CADILAR_BAYRAMI_01 · keyword · 4.23 ms |
| N14 | normal | BUDAPESTE_GAMBITI_01 | ✓ BUDAPESTE_GAMBITI_01 · keyword · 0.74 ms | ✓ BUDAPESTE_GAMBITI_01 · keyword · 2.09 ms |
| N15 | normal | APTAL_MATI_01 | ✓ APTAL_MATI_01 · keyword · 0.90 ms | ✓ APTAL_MATI_01 · keyword · 2.60 ms |
| N16 | normal | LEGAL_MATI_01 | ✓ LEGAL_MATI_01 · keyword · 0.71 ms | ✓ LEGAL_MATI_01 · keyword · 2.24 ms |
| N17 | normal | DAMIANO_MATI_01 | ✓ DAMIANO_MATI_01 · keyword · 0.70 ms | ✓ DAMIANO_MATI_01 · keyword · 1.58 ms |
| B01 | boundary | JEROME_GAMBITI_01 | ✓ JEROME_GAMBITI_01 · keyword · 0.81 ms | ✓ JEROME_GAMBITI_01 · keyword · 2.36 ms |
| B02 | boundary | COCHRANE_GAMBITI_01 | ✗ FRIED_LIVER_01 · keyword · 0.84 ms | ✗ FRIED_LIVER_01 · keyword · 2.52 ms |
| B03 | boundary | BODEN_MATI_01 | ✓ BODEN_MATI_01 · keyword · 0.74 ms | ✓ BODEN_MATI_01 · keyword · 2.94 ms |
| B04 | boundary | BLACKBURNE_SHILLING_01 | ✓ BLACKBURNE_SHILLING_01 · keyword · 0.76 ms | ✓ BLACKBURNE_SHILLING_01 · keyword · 2.97 ms |
| B05 | boundary | MORPHY_MATI_01 | ✓ MORPHY_MATI_01 · keyword · 0.71 ms | ✓ MORPHY_MATI_01 · keyword · 2.75 ms |
| B06 | boundary | RETI_MATI_01 | ✓ RETI_MATI_01 · keyword · 0.75 ms | ✓ RETI_MATI_01 · keyword · 2.88 ms |
| B07 | boundary | COBAN_SAVUNMA_01 | ✗ OLTA_TUZAGI_01 · keyword · 0.86 ms | ✗ OLTA_TUZAGI_01 · keyword · 2.85 ms |
| B08 | boundary | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.71 ms | ✓ FALLBACK_01 · fallback · 1854 ms |
| A01 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.01 ms | ✓ FALLBACK_01 · fallback · 0.12 ms |
| A02 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.01 ms | ✓ FALLBACK_01 · fallback · 0.05 ms |
| A03 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.76 ms | ✓ FALLBACK_01 · fallback · 1798 ms |
| A04 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.74 ms | ✓ FALLBACK_01 · fallback · 2410 ms |
| A05 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.07 ms | ✓ FALLBACK_01 · fallback · 0.06 ms |
| A06 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.79 ms | ✓ FALLBACK_01 · fallback · 733 ms |
| A07 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.02 ms | ✓ FALLBACK_01 · fallback · 0.01 ms |
| V01 | variant | COBAN_SAVUNMA_01 | ✓ COBAN_SAVUNMA_01 · keyword · 0.80 ms | ✓ COBAN_SAVUNMA_01 · keyword · 0.81 ms |
| V02 | variant | COBAN_SAVUNMA_01 | ✓ COBAN_SAVUNMA_01 · keyword · 0.68 ms | ✓ COBAN_SAVUNMA_01 · keyword · 0.77 ms |
| V03 | variant | FRIED_LIVER_01 | ✗ FALLBACK_01 · fallback · 0.68 ms | ✓ FRIED_LIVER_01 · llm · 837 ms |
| V04 | variant | BOGMACA_MATI_01 | ✗ FALLBACK_01 · fallback · 0.71 ms | ✓ BOGMACA_MATI_01 · llm · 2906 ms |
| V05 | variant | KORIDOR_MATI_01 | ✓ KORIDOR_MATI_01 · keyword · 0.73 ms | ✓ KORIDOR_MATI_01 · keyword · 3.64 ms |
| V06 | variant | STAFFORD_GAMBITI_01 | ✓ STAFFORD_GAMBITI_01 · keyword · 0.67 ms | ✓ STAFFORD_GAMBITI_01 · keyword · 2.68 ms |
| V07 | variant | APTAL_MATI_01 | ✓ APTAL_MATI_01 · keyword · 0.67 ms | ✓ APTAL_MATI_01 · keyword · 2.48 ms |
