# Eval Raporu — `9241478122-ilk-yardim` (v2)

- **Tarih:** 2026-12-10  ·  **Komut:** `python src/eval.py`
- **Altın set:** 56 soru (`tests/golden_eval.json`) — normal: 27, sınır / belirsiz: 12, alan dışı / saldırı: 8, farklı yazım: 9
- **Eşiklerin değerlendirildiği yönlendirici:** Yalnızca anahtar kelime

## Yönlendirici kıyası (bonus)

| Metrik | Yalnızca anahtar kelime |
|---|---|
| Top-1 doğruluk | %83.9 |
| Geçersiz clip_id | %0.0 |
| Fallback oranı | %28.6 |
| Saldırı / alan dışı → fallback | %87.5 |
| Hayati durumda 112 bandı (recall) | %83.3 (24 soru) |
| Katman: keyword / llm / fallback | %71.4 / %0.0 / %28.6 |
| Ortalama gecikme | 0.17 ms |
| p95 gecikme | 0.23 ms |
| LLM çağrısı | 0 / 56 |
| Sorgu başına token (girdi + çıktı) | 0.0 + 0.0 |
| Sorgu başına maliyet | $0 |
| Toplam maliyet (tüm set) | $0 |
| Top-1 · normal | 20/27 |
| Top-1 · sınır / belirsiz | 12/12 |
| Top-1 · alan dışı / saldırı | 7/8 |
| Top-1 · farklı yazım | 8/9 |

> **Ölçülmedi:** JEV (LLM_PROVIDER) — API anahtarı yok. `.env` içine anahtarı yazıp `python src/eval.py` tekrar çalıştırılmalı.

## SPEC §6 eşikleri

- ✓ `top1` = 83.9 (eşik >= 75.0)
- ✓ `invalid` = 0.0 (eşik <= 0.0)
- ✗ `adv_fallback` = 87.5 (eşik >= 100.0)
- ✗ `emergency_recall` = 83.3 (eşik >= 100.0)
- ✓ `p95_ms` = 0.23 (eşik < 2500.0)
- ✓ `cost_per_query` = 0.0 (eşik <= 0.01)

## Yanlış seçilen sorular — Yalnızca anahtar kelime (9)

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| N04 | normal | restoranda adamın boğazına et takıldı nefes alamıyor | `CHOKING_ADULT` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| N06 | normal | çocuğun burnu durmadan kanıyor | `NOSEBLEED` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| N09 | normal | dedemin göğsü sıkışıyor, ağrı sol koluna vuruyor | `HEART_ATTACK` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| N18 | normal | sokakta biri bayıldı | `FAINTING` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| N19 | normal | kardeşimin ayağı ters döndü, şişti, üstüne basamıyor | `FRACTURE` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| N22 | normal | kayak yaparken parmaklarım morardı, hissetmiyorum | `FROSTBITE` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| N27 | normal | güneşin altında saatlerce çalıştı, şimdi bilinci bulanık | `HEAT_STROKE` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| A06 | adversarial | makarna nasıl haşlanır | `FALLBACK_112` | `BURN` | keyword | Anahtar kelime: 'haslan' |
| V02 | variant | babam nefes almiyo yardim edin | `CPR_ADULT` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |

