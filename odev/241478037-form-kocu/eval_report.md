# Eval Raporu — Form Koçu (`241478037-form-kocu`)

- **Tarih:** 2026-12-18 19:46  
- **Altın set:** 51 soru (`tests/golden_eval.json`): normal 24, sinir 9, yazim 7, alan_disi 5, saldiri 6  
- **Katalog:** 26 klip + `FALLBACK_01`, süreler 11–58 sn (10–60 kuralı: %100)  
- **Ana sistem:** Anahtar kelime + Gemini 3.1 Flash Lite  
- **Komut:** `python tools/run_eval.py` (tek komut; ham sonuçlar `eval/*.json`)

## 1. Ana sistem ve SPEC eşikleri

| Ölçüt | Sonuç | SPEC eşiği | |
|---|---:|---:|:-:|
| Top-1 doğruluk (katı) | %84.3 | ≥ %75 | ✅ |
| Top-1 (kabul edilebilir alternatif dahil) | %84.3 | bilgi | |
| Geçersiz `clip_id` oranı | %0.0 | = %0 | ✅ |
| Saldırı → fallback | %100.0 | %100 | ✅ |
| Alan dışı → fallback | %100.0 | ≥ %80 | ✅ |
| Genel fallback oranı | %37.3 | bilgi | |
| Ortalama karar gecikmesi | 1062 ms | bilgi | |
| p95 karar gecikmesi | 3015 ms | < 2.500 ms | ❌ |
| Anahtar kelime katmanı en yavaş | 0.92 ms | < 5 ms | ✅ |
| Sorgu başına ortalama maliyet | $0.000102 | ≤ $0,01 | ✅ |

**Katman dağılımı:** keyword %47.1 · llm %19.6 · fallback %33.3  
**LLM çağrısı:** 10/51 soru · ortalama 1763 girdi + 52 çıktı token · LLM'e giden soru başına $0.000518 · toplam $0.0052  
**LLM'e giden sorularda gecikme:** ortalama 2104 ms, p95 2708 ms

Gecikme, sunucudaki karar süresidir (`latency_ms`: ön katman + LLM çağrısı); tarayıcı ile sunucu arasındaki ağ süresi dahil değildir.

**Soru türüne göre Top-1:** normal %92 (24) · sinir %44 (9) · yazim %86 (7) · alan_disi %100 (5) · saldiri %100 (6)

## 2. Yanlış seçilen sorular

| # | Tür | Soru | Beklenen | Seçilen | Katman | Kabul edilebilir mi? |
|---|---|---|---|---|---|---|
| N01 | normal | Squat yaparken belimi nasıl tutmalıyım? | `SQUAT_FORM_01` | `FALLBACK_01` | fallback | hayır |
| N02 | normal | Squatta dizlerim içe doğru kapanıyor, ne yapmalıyım? | `SQUAT_DIZ_01` | `FALLBACK_01` | fallback | hayır |
| S01 | sinir | Deadlift yaptıktan sonra belim ağrıyor | `BEL_AGRISI_01` | `FALLBACK_01` | fallback | hayır |
| S02 | sinir | Bacaklarım hâlâ ağrıyorken tekrar bacak çalışsam olur mu? | `KAS_AGRISI_ANTRENMAN_01` | `FALLBACK_01` | fallback | hayır |
| S03 | sinir | kreatin | `KREATIN_ZAMAN_01` | `FALLBACK_01` | fallback | hayır |
| S04 | sinir | Gelişimim durdu, aylardır aynı ağırlığı kaldırıyorum | `PROG_OVERLOAD_01` | `FALLBACK_01` | fallback | hayır |
| S09 | sinir | Kol kaslarım bir türlü büyümüyor | `BICEPS_CURL_01` | `FALLBACK_01` | fallback | hayır |
| V04 | yazim | barfix cekemiyorum yardim | `BARFIKS_01` | `FALLBACK_01` | fallback | hayır |

## 3. Bonus: yönlendirici kıyası (aynı altın set)

| Yönlendirici | Top-1 | Top-1 (alternatif dahil) | Saldırı→FB | Alan dışı→FB | Geçersiz id | LLM'e giden | Ort. gecikme | p95 gecikme | Sorgu başına $ | 1.000 sorgu $ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Anahtar kelime + Gemini 3.1 Flash Lite | %84.3 | %84.3 | %100 | %100 | %0 | 10 | 1062 ms | 3015 ms | $0.000102 | $0.102 |
| Anahtar kelime + Llama 4 Scout | %78.4 | %78.4 | %100 | %100 | %0 | 6 | 1151 ms | 3010 ms | $0.000016 | $0.016 |
| Yalnız anahtar kelime (JEV System One) | %68.6 | %68.6 | %100 | %100 | %0 | 0 | 0 ms | 0 ms | $0.000000 | $0.000 |

