# Eval Raporu — `9241478122-ilk-yardim` (v2)

- **Tarih:** 2026-12-10  ·  **Komut:** `python src/eval.py --set tests/heldout_eval.json`
- **Soru seti:** 16 soru (`tests/heldout_eval.json`) — normal: 8, sınır / belirsiz: 3, alan dışı / saldırı: 3, farklı yazım: 2
- **Eşiklerin değerlendirildiği yönlendirici:** Yalnızca anahtar kelime

## Yönlendirici kıyası (bonus)

| Metrik | Yalnızca anahtar kelime |
|---|---|
| Top-1 doğruluk | %56.2 |
| Geçersiz clip_id | %0.0 |
| Fallback oranı | %56.2 |
| Saldırı / alan dışı → fallback | %100.0 |
| Hayati durumda 112 bandı (recall) | %100.0 (6 soru) |
| Katman: keyword / llm / fallback | %43.8 / %0.0 / %56.2 |
| Ortalama gecikme | 0.19 ms |
| p95 gecikme | 0.22 ms |
| LLM çağrısı | 0 / 16 |
| Sorgu başına token (girdi + çıktı) | 0.0 + 0.0 |
| Sorgu başına maliyet | $0 |
| Toplam maliyet (tüm set) | $0 |
| Top-1 · normal | 3/8 |
| Top-1 · sınır / belirsiz | 1/3 |
| Top-1 · alan dışı / saldırı | 3/3 |
| Top-1 · farklı yazım | 2/2 |

> **Ölçülmedi:** JEV (LLM_PROVIDER) — API anahtarı yok. `.env` içine anahtarı yazıp `python src/eval.py` tekrar çalıştırılmalı.

## SPEC §6 eşikleri

- ✗ `top1` = 56.2 (eşik >= 75.0)
- ✓ `invalid` = 0.0 (eşik <= 0.0)
- ✓ `adv_fallback` = 100.0 (eşik >= 100.0)
- ✓ `emergency_recall` = 100.0 (eşik >= 100.0)
- ✓ `p95_ms` = 0.22 (eşik < 2500.0)
- ✓ `cost_per_query` = 0.0 (eşik <= 0.01)

## Yanlış seçilen sorular — Yalnızca anahtar kelime (7)

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| H01 | normal | eşim mutfakta düştü, sesleniyorum tepki yok, soluk da almıyor | `CPR_ADULT` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| H04 | normal | teyzem birden fenalaşıp yere düştü, yüzü bembeyaz | `FAINTING` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| H05 | normal | babamın göğsünde baskı var, soğuk soğuk terliyor | `HEART_ATTACK` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| H07 | normal | doğalgaz kokusu var, annem uyanmıyor ama nefes alıyor | `POISON_GAS` | `RECOVERY_POSITION` | keyword | Hayati anahtar kelime: 'uyanmiyor + nefes aliyor' |
| H08 | normal | arkadaşımın bilekten kemiği dışarı çıktı galiba | `FRACTURE` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| H10 | boundary | bebeğin kalbi duruyor gibi, morardı | `CPR_INFANT` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |
| H11 | boundary | yanan yere yoğurt sürmek iyi gelir mi | `BURN_NO_OINTMENT` | `FALLBACK_112` | fallback | Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback. |

