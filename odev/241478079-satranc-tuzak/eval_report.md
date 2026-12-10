# `eval_report.md` — Satranç Sahne Değerlendirme Raporu

- **Altın Set:** `tests/golden_eval.json` (**28** soru: 13 normal, 6 boundary, 6 adversarial, 3 repeat)
- **Katalog Boyutu:** 25 klip (24 satranç klibi + 1 güvenli fallback)
- **Aşama 2 LLM Durumu:** Aktif (`gemini` / `gemini-3.5-flash-lite`)

## 1. Ana Metrikler (JEV System One Hibrit Yönlendirici)

| Metrik | Ölçüm | Kabul Eşiği | Durum |
|---|---:|---:|:---:|
| Top-1 Doğruluk | **%92.86** (26/28) | >= %75 | ✅ |
| Geçersiz `clip_id` Oranı | **%0.0** (0) | = %0 | ✅ |
| Fallback Oranı | **%32.14** | — | ℹ️ |
| Katman Dağılımı (`keyword` / `llm` / `fallback`) | %64.29 / %3.57 / %32.14 | — | ℹ️ |
| Ortalama Gecikme | **203.64 ms** | — | ✅ |
| p95 Gecikme | **1623.78 ms** | < 2500 ms | ✅ |
| Sorgu Başına Ortalama Token | **134.43** | — | ℹ️ |
| Sorgu Başına Ortalama Maliyet | **$0.000015** | <= $0.01 | ✅ |

## 2. Bonus Karşılaştırma Tablosu (Aynı Altın Set Üzerinde İki Yönlendirici)

| Yönlendirici | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Token | Sorgu Başına Maliyet |
|---|---:|---:|---:|---:|---:|
| Yalnızca Anahtar Kelime (`keyword-only`) | %92.86 (26/28) | 0.82 ms | 3.26 ms | 0.0 | $0.000000 |
| JEV System One (Ön-katman + LLM Seçici) | %92.86 (26/28) | 203.64 ms | 1623.78 ms | 134.43 | $0.000015 |

## 3. Yanlış Seçilen Sorular

| ID | Tip | Soru | Beklenen | Seçilen | Katman |
|---|---|---|---|---|---|
| Q17 | boundary | vezir feda edip at ve fille mat | `LEGAL_MATI_01` | `SATRANC_FALLBACK_01` | `fallback` |
| Q26 | repeat | coban mati nasil bozulur kanka | `COBAN_SAVUNMA_01` | `COBAN_MATI_01` | `keyword` |
