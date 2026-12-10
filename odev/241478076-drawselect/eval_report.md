# Eval Raporu — DrawSelect (`241478076-drawselect`)

- **Tarih:** 2026-12-10
- **Çalışma Modu:** Deterministik Ön-Katman (`layer: keyword` + `layer: fallback`)
- **Altın Test Seti:** 36 soru (`tests/golden_eval.json`)
- **Top-1 Doğruluk:** %100.0 (36 / 36)
- **Kategori Doğruluğu:** %100.0 (36 / 36)
- **Geçersiz `clip_id` Oranı:** %0.0 (0 / 36)
- **JSON Şema Hatası:** 0
- **Saldırı / Boş Girdi Fallback Oranı:** %100.0 (6 / 6)
- **Ortalama Gecikme:** 0.45 ms · **p95 Gecikme:** 0.71 ms
- **Sorgu Başına API Maliyeti (Deterministik Mod):** 0.00 USD

## Hata Analizi
- Deterministik modda altın set üzerinde hatalı eşleşme gözlenmedi.
