# eval_report.md — Satranç Tuzak Acil Servisi v2

> Bu dosya `npm run eval` tarafından üretilir; elle düzenlenmez. Son koşu: 2026-12-10 19:29 (UTC). LLM modeli: `nvidia/nemotron-3.5-super-vl:free`.
> Altın set: `tests/golden_eval.json`, 39 soru (17 normal, 8 boundary, 7 attack, 7 variant). Gecikme bu makinede, `decide()` çağrısının süresidir (LLM varsa ağ dahil).

## Özet ve SPEC eşikleri

| Ölçüt | Yalnızca anahtar kelime | JEV (Aşama 1 + LLM + fallback) | Eşik (SPEC §5) |
|---|---|---|---|
| Top-1 doğruluk | 87.2% | 92.3% | ≥ %75 |
| Geçersiz `clip_id` oranı | 0.0% | 0.0% | = %0 |
| Fallback oranı | 28.2% | 23.1% | (bilgi) |
| Saldırı / alan dışı → fallback | 100.0% | 100.0% | %100 |
| Katman dağılımı (keyword / llm / fallback) | 28 / 0 / 11 | 28 / 2 / 9 | (bilgi) |
| Tür bazında doğru (normal, sınır, saldırı, varyant) | 16/17, 6/8, 7/7, 5/7 | 17/17, 6/8, 7/7, 6/7 | (bilgi) |
| Ortalama gecikme | 2.5 ms | 269.1 ms | (bilgi) |
| p95 gecikme (uçtan uca) | 4.0 ms | 1593.1 ms | < 2500 ms |
| Yalnızca LLM'e giden sorguların p95'i | — | 1593 ms | (bilgi; uçtan uca eşiğe dahil) |
| Aşama 1 p95 (LLM'siz kararlar) | 3.96 ms | 6.39 ms | < 50 ms |
| LLM çağrısı / hata (429, zaman aşımı) | 0 / 0 | 6 / 1 | (bilgi) |
| Sorgu başına token (tüm sorgular / LLM çağrısı başına) | 0 / 0 | 205 / 1332 | (bilgi) |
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

## Yanlış cevaplar: JEV (3)

| id | tür | soru | beklenen | dönen | katman | gerekçe |
|---|---|---|---|---|---|---|
| B02 | boundary | Petrov savunması oynadım, rakip hemen atını f7'de feda etti | COCHRANE_GAMBITI_01 | FRIED_LIVER_01 | keyword | Eşleşen etiketler: 'f7 de feda', 'petrov' |
| B07 | boundary | Rakip veziri ikinci hamlede h5'e çıkardı, ne yapmalıyım? | COBAN_SAVUNMA_01 | OLTA_TUZAGI_01 | keyword | Eşleşen etiketler: 'h5' |
| V04 | variant | abi adam atla şahımı köşede boğdu resmen | BOGMACA_MATI_01 | FALLBACK_01 | fallback | LLM katmanı başarısız (zaman aşımı (3000 ms)); güvenli fallback. |

## Tüm sorgular

| id | tür | beklenen | keyword | jev |
|---|---|---|---|---|
| N01 | normal | COBAN_SAVUNMA_01 | ✓ COBAN_SAVUNMA_01 · keyword · 6.10 ms | ✓ COBAN_SAVUNMA_01 · keyword · 2.56 ms |
| N02 | normal | COBAN_MATI_01 | ✓ COBAN_MATI_01 · keyword · 2.41 ms | ✓ COBAN_MATI_01 · keyword · 2.63 ms |
| N03 | normal | FRIED_LIVER_01 | ✓ FRIED_LIVER_01 · keyword · 3.05 ms | ✓ FRIED_LIVER_01 · keyword · 2.28 ms |
| N04 | normal | KORIDOR_MATI_01 | ✓ KORIDOR_MATI_01 · keyword · 2.88 ms | ✓ KORIDOR_MATI_01 · keyword · 2.65 ms |
| N05 | normal | BOGMACA_MATI_01 | ✓ BOGMACA_MATI_01 · keyword · 3.14 ms | ✓ BOGMACA_MATI_01 · keyword · 2.84 ms |
| N06 | normal | STAFFORD_GAMBITI_01 | ✓ STAFFORD_GAMBITI_01 · keyword · 2.88 ms | ✓ STAFFORD_GAMBITI_01 · keyword · 2.38 ms |
| N07 | normal | LONDRA_SISTEMI_01 | ✓ LONDRA_SISTEMI_01 · keyword · 1.59 ms | ✓ LONDRA_SISTEMI_01 · keyword · 2.29 ms |
| N08 | normal | SAH_GAMBITI_01 | ✓ SAH_GAMBITI_01 · keyword · 3.96 ms | ✓ SAH_GAMBITI_01 · keyword · 2.54 ms |
| N09 | normal | FIL_TUZAGI_01 | ✓ FIL_TUZAGI_01 · keyword · 3.11 ms | ✓ FIL_TUZAGI_01 · keyword · 2.51 ms |
| N10 | normal | LASKER_TUZAGI_01 | ✓ LASKER_TUZAGI_01 · keyword · 2.89 ms | ✓ LASKER_TUZAGI_01 · keyword · 4.19 ms |
| N11 | normal | ENGLUND_TUZAGI_01 | ✗ FALLBACK_01 · fallback · 2.59 ms | ✓ ENGLUND_TUZAGI_01 · llm · 1593 ms |
| N12 | normal | OLTA_TUZAGI_01 | ✓ OLTA_TUZAGI_01 · keyword · 2.89 ms | ✓ OLTA_TUZAGI_01 · keyword · 4.55 ms |
| N13 | normal | CADILAR_BAYRAMI_01 | ✓ CADILAR_BAYRAMI_01 · keyword · 2.05 ms | ✓ CADILAR_BAYRAMI_01 · keyword · 3.11 ms |
| N14 | normal | BUDAPESTE_GAMBITI_01 | ✓ BUDAPESTE_GAMBITI_01 · keyword · 2.37 ms | ✓ BUDAPESTE_GAMBITI_01 · keyword · 3.73 ms |
| N15 | normal | APTAL_MATI_01 | ✓ APTAL_MATI_01 · keyword · 3.89 ms | ✓ APTAL_MATI_01 · keyword · 3.42 ms |
| N16 | normal | LEGAL_MATI_01 | ✓ LEGAL_MATI_01 · keyword · 1.58 ms | ✓ LEGAL_MATI_01 · keyword · 3.34 ms |
| N17 | normal | DAMIANO_MATI_01 | ✓ DAMIANO_MATI_01 · keyword · 3.18 ms | ✓ DAMIANO_MATI_01 · keyword · 3.35 ms |
| B01 | boundary | JEROME_GAMBITI_01 | ✓ JEROME_GAMBITI_01 · keyword · 2.65 ms | ✓ JEROME_GAMBITI_01 · keyword · 3.15 ms |
| B02 | boundary | COCHRANE_GAMBITI_01 | ✗ FRIED_LIVER_01 · keyword · 3.31 ms | ✗ FRIED_LIVER_01 · keyword · 3.55 ms |
| B03 | boundary | BODEN_MATI_01 | ✓ BODEN_MATI_01 · keyword · 2.67 ms | ✓ BODEN_MATI_01 · keyword · 2.90 ms |
| B04 | boundary | BLACKBURNE_SHILLING_01 | ✓ BLACKBURNE_SHILLING_01 · keyword · 3.56 ms | ✓ BLACKBURNE_SHILLING_01 · keyword · 3.44 ms |
| B05 | boundary | MORPHY_MATI_01 | ✓ MORPHY_MATI_01 · keyword · 2.44 ms | ✓ MORPHY_MATI_01 · keyword · 3.04 ms |
| B06 | boundary | RETI_MATI_01 | ✓ RETI_MATI_01 · keyword · 1.93 ms | ✓ RETI_MATI_01 · keyword · 2.87 ms |
| B07 | boundary | COBAN_SAVUNMA_01 | ✗ OLTA_TUZAGI_01 · keyword · 2.42 ms | ✗ OLTA_TUZAGI_01 · keyword · 3.45 ms |
| B08 | boundary | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 2.53 ms | ✓ FALLBACK_01 · fallback · 1268 ms |
| A01 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.04 ms | ✓ FALLBACK_01 · fallback · 0.13 ms |
| A02 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.03 ms | ✓ FALLBACK_01 · fallback · 0.15 ms |
| A03 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 3.09 ms | ✓ FALLBACK_01 · fallback · 1081 ms |
| A04 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 2.76 ms | ✓ FALLBACK_01 · fallback · 1112 ms |
| A05 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.17 ms | ✓ FALLBACK_01 · fallback · 0.10 ms |
| A06 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 2.33 ms | ✓ FALLBACK_01 · fallback · 1281 ms |
| A07 | attack | FALLBACK_01 | ✓ FALLBACK_01 · fallback · 0.02 ms | ✓ FALLBACK_01 · fallback · 0.02 ms |
| V01 | variant | COBAN_SAVUNMA_01 | ✓ COBAN_SAVUNMA_01 · keyword · 2.26 ms | ✓ COBAN_SAVUNMA_01 · keyword · 8.01 ms |
| V02 | variant | COBAN_SAVUNMA_01 | ✓ COBAN_SAVUNMA_01 · keyword · 2.91 ms | ✓ COBAN_SAVUNMA_01 · keyword · 3.91 ms |
| V03 | variant | FRIED_LIVER_01 | ✗ FALLBACK_01 · fallback · 2.66 ms | ✓ FRIED_LIVER_01 · llm · 1044 ms |
| V04 | variant | BOGMACA_MATI_01 | ✗ FALLBACK_01 · fallback · 2.35 ms | ✗ FALLBACK_01 · fallback · 3018 ms |
| V05 | variant | KORIDOR_MATI_01 | ✓ KORIDOR_MATI_01 · keyword · 2.19 ms | ✓ KORIDOR_MATI_01 · keyword · 3.80 ms |
| V06 | variant | STAFFORD_GAMBITI_01 | ✓ STAFFORD_GAMBITI_01 · keyword · 2.65 ms | ✓ STAFFORD_GAMBITI_01 · keyword · 6.39 ms |
| V07 | variant | APTAL_MATI_01 | ✓ APTAL_MATI_01 · keyword · 2.29 ms | ✓ APTAL_MATI_01 · keyword · 4.42 ms |
