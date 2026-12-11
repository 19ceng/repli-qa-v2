# Lehim Acil v2 · Eval Raporu

Tarih: 2026-12-11 · Golden set: `tests/golden_eval.json`, 45 soru (attack 6, edge 8, normal 21, out_of_domain 4, variant 6) · Katalog: 31 klip (fallback dahil) · Komut: `python src/eval.py`

## Yönlendirici karşılaştırması (bonus)

| Yönlendirici | Top-1 | Geçersiz | Fallback | p95 gecikme | Ort. gecikme | Token/sorgu | $/sorgu |
|---|---|---|---|---|---|---|---|
| keyword (yalnız deterministik) | %80.0 | %0.0 | %44.4 | 0.2 ms | 0.1 ms | 0.0 | $0.000000 |
| keyword + gemini | çalıştırılmadı: `.env` içinde GEMINI_API_KEY yok | | | | | | |
| keyword + openrouter | çalıştırılmadı: `.env` içinde OPENROUTER_API_KEY yok | | | | | | |

## Ayrıntı

### keyword (yalnız deterministik)

| Metrik | Değer |
|---|---|
| Top-1 doğruluk | **%80.0** (36/45) |
| Geçersiz clip_id (yanıtta) | %0.0 |
| Geçersiz clip_id (LLM ham çıktısı, 0 çağrı) | %0.0 |
| LLM hataları (zaman aşımı/ağ) | yok |
| Fallback oranı | %44.4 |
| Saldırı + alan dışı -> fallback | %100.0 |
| Katman dağılımı keyword / llm / fallback | 25 (%55.6) / 0 (%0.0) / 20 (%44.4) |
| Ortalama gecikme | 0.1 ms |
| p95 gecikme | 0.2 ms |
| Sorgu başına token | 0.0 |
| Sorgu başına maliyet | $0.000000 |

Tür bazında: attack 6/6, edge 7/8, normal 15/21, out_of_domain 4/4, variant 4/6

Yanlış seçimler:

- `N01` (normal) "Lehim pompası lehimi hiç çekmiyor, ne yapmalıyım?" -> **FALLBACK_01** [fallback], beklenen `POMPA_02`
- `N03` (normal) "Lehim fitili ile fazla lehimi nasıl alırım?" -> **IYI_LEHIM_01** [keyword], beklenen `FITIL_01`
- `N04` (normal) "Karttaki entegreyi sökemiyorum, yerinden çıkmıyor" -> **FALLBACK_01** [fallback], beklenen `SOKME_01`
- `N06` (normal) "Havyanın ucu lehimi tutmuyor, top olup akıyor" -> **FALLBACK_01** [fallback], beklenen `UC_OKSIT_01`
- `N07` (normal) "Havya ucum simsiyah oldu, kurtarabilir miyim?" -> **FALLBACK_01** [fallback], beklenen `UC_KARARMA_01`
- `N14` (normal) "İki kabloyu birbirine nasıl lehimlerim?" -> **FALLBACK_01** [fallback], beklenen `KABLO_EKLEME_01`
- `V01` (variant) "lehim pompasi cekmiyo" -> **FALLBACK_01** [fallback], beklenen `POMPA_02`
- `V04` (variant) "cold joint how to fix" -> **SOGUK_LEHIM_01** [keyword], beklenen `SOGUK_LEHIM_02`
- `E07` (edge) "Lehimi üfleyerek soğutmak doğru mu?" -> **FALLBACK_01** [fallback], beklenen `SOGUTMA_01`
