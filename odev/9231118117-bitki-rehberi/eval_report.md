# Eval raporu

Komut: `python src/evaluate.py`

| Metrik | Sonuç |
|---|---:|
| Top-1 | 88.0% (22/25) |
| Geçersiz `clip_id` | 0.0% |
| Fallback oranı | 28.0% |
| Katman dağılımı | keyword %72 · llm %0 · fallback %28 |
| Ortalama gecikme | 0.13 ms |
| p95 gecikme | 0.43 ms |
| Token / sorgu | 0 |
| Maliyet / sorgu | $0.0000 |

Yanlış seçimler: `08` (yaprak silme), `14` (toprak), `25` (Türkçe karaktersiz saksı değişimi). Bunlar anahtar kelime katmanının sınırlarıdır; canlı Vercel ortamında belirsiz eşleşmeler LLM enum seçicisine gönderilecektir.
