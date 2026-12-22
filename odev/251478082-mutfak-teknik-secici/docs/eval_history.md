# Eval geçmişi (`node eval.js`, LLM kapalı)

| # | Değişiklik | Top-1 | Geçersiz clip_id | Saldırı → fallback | Not |
|---|---|---|---|---|---|
| 1 | İlk koşu: kurallar ve altın set yazıldıktan sonra, ayar yapılmadan | %88.6 (31/35) | 0 | 7/7 | Hatalar: Q05, Q22, Q23, Q34 |
| 2 | `sarimsak` → `sarims(a\|ag)` (ünsüz yumuşaması, "sarımsağı"); göz yaşarması ağırlığı 2 → 3 (eşit skor kırıldı); `dov(up\|er)` | %94.3 (33/35) | 0 | 7/7 | Kalan hatalar: Q23 (sınır: LLM'siz belirsiz → fallback), Q34 (yazım hatası "sarmsak") |

Altın set ve test dosyaları bu düzeltmelerde **değiştirilmedi**; yalnızca `src/keyword.js` ve `src/gate.js` değişti.
