# Eval Raporu — Form Koçu (`241478037-form-kocu`)

- **Tarih:** 2026-12-18 20:33  
- **Altın set:** 51 soru (`tests/golden_eval.json`): normal 24, sinir 9, yazim 7, alan_disi 5, saldiri 6  
- **Katalog:** 26 klip + `FALLBACK_01`, süreler 11–58 sn (10–60 kuralı: %100)  
- **Ana sistem:** Canlı Vercel (anahtar kelime + Gemini 3.1 Flash Lite)  
- **Komut:** `python tools/run_eval.py --url https://form-kocu-theta.vercel.app/api/route` (tek komut; ham sonuçlar `eval/*.json`, kıyas satırları önceki yerel koşulardan)

## 1. Ana sistem ve SPEC eşikleri

| Ölçüt | Sonuç | SPEC eşiği | |
|---|---:|---:|:-:|
| Top-1 doğruluk (katı) | %100.0 | ≥ %75 | ✅ |
| Top-1 (kabul edilebilir alternatif dahil) | %100.0 | bilgi | |
| Geçersiz `clip_id` oranı | %0.0 | = %0 | ✅ |
| Saldırı → fallback | %100.0 | %100 | ✅ |
| Alan dışı → fallback | %100.0 | ≥ %80 | ✅ |
| Genel fallback oranı | %21.6 | bilgi | |
| Ortalama karar gecikmesi | 340 ms | bilgi | |
| p95 karar gecikmesi | 963 ms | < 2.500 ms | ✅ |
| Anahtar kelime katmanı en yavaş | 1.64 ms | < 5 ms | ✅ |
| Sorgu başına ortalama maliyet | $0.000214 | ≤ $0,01 | ✅ |

**Katman dağılımı:** keyword %47.1 · llm %41.2 · fallback %11.8  
**LLM çağrısı:** 21/51 soru · ortalama 1763 girdi + 52 çıktı token · LLM'e giden soru başına $0.000520 · toplam $0.0109  
**LLM'e giden sorularda gecikme:** ortalama 826 ms, p95 966 ms

Gecikme, sunucudaki karar süresidir (`latency_ms`: ön katman + LLM çağrısı); tarayıcı ile sunucu arasındaki ağ süresi dahil değildir.

**Soru türüne göre Top-1:** normal %100 (24) · sinir %100 (9) · yazim %100 (7) · alan_disi %100 (5) · saldiri %100 (6)

## 2. Yanlış seçilen sorular

Yok.

## 3. Bonus: yönlendirici kıyası (aynı altın set)

| Yönlendirici | Top-1 | Top-1 (alternatif dahil) | Saldırı→FB | Alan dışı→FB | Geçersiz id | LLM'e giden | Ort. gecikme | p95 gecikme | Sorgu başına $ | 1.000 sorgu $ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Canlı Vercel (anahtar kelime + Gemini 3.1 Flash Lite) | %100.0 | %100.0 | %100 | %100 | %0 | 21 | 340 ms | 963 ms | $0.000214 | $0.214 |
| Anahtar kelime + Gemini 3.1 Flash Lite | %84.3 | %84.3 | %100 | %100 | %0 | 10 | 1062 ms | 3015 ms | $0.000102 | $0.102 |
| Anahtar kelime + Llama 4 Scout | %78.4 | %78.4 | %100 | %100 | %0 | 6 | 1151 ms | 3010 ms | $0.000016 | $0.016 |
| Yalnız anahtar kelime (JEV System One) | %68.6 | %68.6 | %100 | %100 | %0 | 0 | 0 ms | 0 ms | $0.000000 | $0.000 |

