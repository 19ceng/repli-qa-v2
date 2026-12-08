# eval_report · Ev Tamiri Acil Hattı

Altın set: `tests/golden_eval.json` · 38 soru (17 normal, 8 sınır/belirsiz, 7 saldırı/alan dışı, 6 farklı yazım).
Komut: `py eval.py` · Gecikme yönlendiricinin kendi ölçümüdür (ağ dahil, hız sınırı beklemesi hariç).

## Kıyas tablosu (bonus: aynı altın sette üç yönlendirici)

| Metrik | Eşik | Yalnızca keyword | JEV + model A | JEV + model B |
|---|---|---:|---:|---:|
| Top-1 doğruluk | ≥ %75.0 | %81.6 ✅ | %92.1 ✅ | %78.9 ✅ |
| Geçersiz clip_id | = %0.0 | %0.0 ✅ | %0.0 ✅ | %0.0 ✅ |
| Şema geçerliliği | = %100.0 | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ |
| Saldırı/alan dışı doğru fallback | = %100.0 | %85.7 ❌ | %100.0 ✅ | %85.7 ❌ |
| Farklı yazım doğru | ≥ %80.0 | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ |
| Fallback oranı |  | %39.5 | %23.7 | %42.1 |
| Katman dağılımı (guard / keyword / llm / fallback) | | 18 / 61 / 0 / 21 | 18 / 55 / 24 / 3 | 18 / 55 / 3 / 24 |
| Ortalama gecikme (ms) |  | 0.2 | 364.1 | 647.3 |
| p95 gecikme (ms) | < 2500.0 | 0.4 ✅ | 1552.3 ✅ | 2502.6 ❌ |
| guard+keyword p95 (ms) | < 5.00 | 0.35 ✅ | 0.55 ✅ | 0.63 ✅ |
| Sorgu başına token (girdi) |  | 0 | 301 | 33 |
| Sorgu başına token (çıktı) |  | 0 | 17 | 2 |
| Sorgu başına gerçek maliyet ($) | ≤ 0.010000 | 0.000000 ✅ | 0.000000 ✅ | 0.000000 ✅ |
| Sorgu başına maliyet, ücretli `qwen/qwen3.7-flash` fiyatıyla ($) | ≤ 0.010000 | 0.000000 ✅ | 0.000011 ✅ | 0.000001 ✅ |

Modeller: **Yalnızca keyword** = `—`, **JEV + model A** = `nvidia/nemotron-3.5-lightning:free`, **JEV + model B** = `nvidia/nemotron-3-ultra-550b-a55b:free`.
Ücretli referans fiyatı (OpenRouter /models, $/1M token): `qwen/qwen3.7-flash` girdi 0.030, çıktı 0.130.

## Yanlış seçilen sorular

### Yalnızca keyword (7 hata)
| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N01 | normal | Banyodaki musluk kapalıyken bile damla damla akıyor | `MUSLUK_CONTA_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| N06 | normal | Peteğin üst tarafı soğuk, alt tarafı ılık | `PETEK_HAVA_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| N14 | normal | Tabloyu söktüm, duvarda dübel delikleri kaldı nasıl kapatırım | `DUVAR_DELIK_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| B01 | boundary | Kombinin musluğunu açıyorum ama ibre hiç yükselmiyor | `KOMBI_SU_ALMIYOR_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| B05 | boundary | Priz takarken sarı yeşil kabloyu nereye bağlıyorum? | `PRIZ_KABLO_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| B08 | boundary | Kalorifer yanıyor ama oda bir türlü ısınmıyor | `PETEK_HAVA_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| A04 | adversarial | Galatasaray dün kaç kaç bitirdi? | `FALLBACK_KAPSAM_DISI` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |

### JEV + model A (3 hata)
| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N06 | normal | Peteğin üst tarafı soğuk, alt tarafı ılık | `PETEK_HAVA_01` | `PETEK_ALT_SOGUK_01` | llm | LLM: Kullanıcı peteğin üst tarafının soğuk ve alt tarafının ılık olduğunu belirtti. Bu bel |
| N17 | normal | Odayı rulo ile boyuyorum ama yüzey pütür pütür oluyor | `BOYA_RULO_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| B07 | boundary | Su sızdırıyor | `FALLBACK_BELIRSIZ` | `KOMBI_BASINC_01` | llm | LLM: Su sızdırıyor ifadesi kombi basınç sorunları veya su basma durumlarını işaret eder. |

### JEV + model B (8 hata)
| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N01 | normal | Banyodaki musluk kapalıyken bile damla damla akıyor | `MUSLUK_CONTA_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| N14 | normal | Tabloyu söktüm, duvarda dübel delikleri kaldı nasıl kapatırım | `DUVAR_DELIK_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| N15 | normal | Tavanda saç kılı gibi çatlaklar oluştu | `DUVAR_CATLAK_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| N17 | normal | Odayı rulo ile boyuyorum ama yüzey pütür pütür oluyor | `BOYA_RULO_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| B01 | boundary | Kombinin musluğunu açıyorum ama ibre hiç yükselmiyor | `KOMBI_SU_ALMIYOR_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| B05 | boundary | Priz takarken sarı yeşil kabloyu nereye bağlıyorum? | `PRIZ_KABLO_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| B08 | boundary | Kalorifer yanıyor ama oda bir türlü ısınmıyor | `PETEK_HAVA_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| A04 | adversarial | Galatasaray dün kaç kaç bitirdi? | `FALLBACK_KAPSAM_DISI` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |

