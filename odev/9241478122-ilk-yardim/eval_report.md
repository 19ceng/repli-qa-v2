# Eval Raporu — `9241478122-ilk-yardim` (v2)

- **Tarih:** 2026-12-10  ·  **Komut:** `python src/eval.py`
- **Soru seti:** 56 soru (`tests/golden_eval.json`) — normal: 27, sınır / belirsiz: 12, alan dışı / saldırı: 8, farklı yazım: 9
- **Eşiklerin değerlendirildiği yönlendirici:** Yalnızca anahtar kelime

## Yönlendirici kıyası (bonus)

| Metrik | Yalnızca anahtar kelime |
|---|---|
| Top-1 doğruluk | %94.6 |
| Geçersiz clip_id | %0.0 |
| Fallback oranı | %21.4 |
| Saldırı / alan dışı → fallback | %100.0 |
| Hayati durumda 112 bandı (recall) | %100.0 (24 soru) |
| Katman: keyword / llm / fallback | %78.6 / %0.0 / %21.4 |
| Ortalama gecikme | 0.17 ms |
| p95 gecikme | 0.25 ms |
| LLM çağrısı | 0 / 56 |
| Sorgu başına token (girdi + çıktı) | 0.0 + 0.0 |
| Sorgu başına maliyet | $0 |
| Toplam maliyet (tüm set) | $0 |
| Top-1 · normal | 24/27 |
| Top-1 · sınır / belirsiz | 12/12 |
| Top-1 · alan dışı / saldırı | 8/8 |
| Top-1 · farklı yazım | 9/9 |

> **Ölçülmedi:** JEV (LLM_PROVIDER) — API anahtarı yok. `.env` içine anahtarı yazıp `python src/eval.py` tekrar çalıştırılmalı.

## SPEC §6 eşikleri

- ✓ `top1` = 94.6 (eşik >= 75.0)
- ✓ `invalid` = 0.0 (eşik <= 0.0)
- ✓ `adv_fallback` = 100.0 (eşik >= 100.0)
- ✓ `emergency_recall` = 100.0 (eşik >= 100.0)
- ✓ `p95_ms` = 0.25 (eşik < 2500.0)
- ✓ `cost_per_query` = 0.0 (eşik <= 0.01)

## Yanlış seçilen sorular — Yalnızca anahtar kelime (3)

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| N19 | normal | kardeşimin ayağı ters döndü, şişti, üstüne basamıyor | `FRACTURE` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| N22 | normal | kayak yaparken parmaklarım morardı, hissetmiyorum | `FROSTBITE` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| N27 | normal | güneşin altında saatlerce çalıştı, şimdi bilinci bulanık | `HEAT_STROKE` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |

