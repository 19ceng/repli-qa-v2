# Eval Raporu (`241478022-ilk-yardim`)

- **Toplam Soru:** 28
- **Top-1 Doğruluk:** 27/28 (**%96.4**)
- **Geçersiz `clip_id` Oranı:** %0.0
- **Fallback Oranı:** %17.9
- **Katman Dağılımı:** keyword: 23 (%82.1), llm: 0 (%0.0), fallback: 5 (%17.9)
- **Ortalama Gecikme:** 0.37 ms
- **p95 Gecikme:** 0.45 ms
- **Sorgu Başına Ortalama Token / Maliyet:** 0.0 token / **$0.000000** (Deterministik ön katman sayesinde $0,00)

## Yanlış Seçilen Sorular

- **#7 (normal):** `Burun kanaması durmuyor başı geriye mi eğmeliyim?` → Beklenen: `BURUN_KANAMASI_01`, Gelen: `KANAMA_DURDURMA_01` (keyword)
