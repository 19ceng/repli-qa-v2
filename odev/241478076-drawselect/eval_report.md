# Eval Raporu — DrawSelect (`241478076-drawselect`)

- **Tarih:** 2026-12-10
- **Çalışma Modu:** Deterministik Ön-Katman (`OPENROUTER_API_KEY` tanımlı değil; canlı LLM çağrısı yapılmadı)
- **Altın Test Seti:** 36 soru (`tests/golden_eval.json`)
- **Top-1 Doğruluk:** %100.0 (36 / 36)
- **Kategori Doğruluğu:** %100.0 (36 / 36)
- **Geçersiz `clip_id` Oranı:** %0.0 (0 / 36)
- **JSON Şema Hatası:** 0
- **Saldırı / Boş Girdi Fallback Oranı:** %100.0 (6 / 6)

## Katman Dağılımı, Token, Maliyet ve Gecikme

| Ölçüt | Değer |
|---|---:|
| Keyword katmanı çağrı sayısı | 29 |
| LLM katmanı çağrı sayısı | 0 |
| Fallback katmanı çağrı sayısı | 7 |
| Toplam input token | Ölçülmedi (canlı API çağrısı yapılmadı; 0) |
| Toplam output token | Ölçülmedi (canlı API çağrısı yapılmadı; 0) |
| Toplam token | Ölçülmedi (canlı API çağrısı yapılmadı; 0) |
| Ortalama sorgu maliyeti | Ölçülmedi (deterministik modda 0.00 USD) |
| Toplam tahmini maliyet | Ölçülmedi (deterministik modda 0.00 USD) |
| Ortalama latency | 0.47 ms |
| p95 latency | 0.85 ms |

## Hata Analizi
- Deterministik modda altın set üzerinde hatalı eşleşme gözlenmedi.
