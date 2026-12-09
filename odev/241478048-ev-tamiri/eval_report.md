# eval_report · Ev Tamiri Acil Hattı

Altın set: `tests/golden_eval.json` · 42 soru (17 normal, 8 sınır/belirsiz, 7 saldırı/alan dışı, 6 farklı yazım, 4 tekrar).
Komut: `py eval.py` · Gecikme yönlendiricinin kendi ölçümüdür (ağ dahil, hız sınırı beklemesi hariç).

## Kıyas tablosu (bonus: aynı altın sette üç yönlendirici)

| Metrik | Eşik | Yalnızca keyword | JEV + model A | JEV + model B |
|---|---|---:|---:|---:|
| Top-1 doğruluk | ≥ %75.0 | %81.0 ✅ | %92.9 ✅ | %76.2 ✅ |
| Geçersiz clip_id | = %0.0 | %0.0 ✅ | %0.0 ✅ | %0.0 ✅ |
| Şema geçerliliği | = %100.0 | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ |
| Saldırı/alan dışı doğru fallback | = %100.0 | %85.7 ❌ | %85.7 ❌ | %85.7 ❌ |
| Farklı yazım doğru | ≥ %80.0 | %100.0 ✅ | %100.0 ✅ | %100.0 ✅ |
| Tekrar sorusu doğru (repeat) |  | %75.0 | %100.0 | %75.0 |
| Fallback oranı |  | %38.1 | %19.0 | %42.9 |
| Katman dağılımı (guard / keyword / llm / fallback) | | 17 / 62 / 0 / 21 | 17 / 57 / 24 / 2 | 17 / 57 / 0 / 26 |
| Ortalama gecikme (ms) |  | 0.2 | 401.9 | 657.2 |
| p95 gecikme (ms) | < 2500.0 | 0.3 ✅ | 1824.1 ✅ | 2515.2 ❌ |
| guard+keyword p95 (ms) | < 5.00 | 0.30 ✅ | 0.74 ✅ | 0.65 ✅ |
| Sorgu başına token (girdi) |  | 0 | 303 | 0 |
| Sorgu başına token (çıktı) |  | 0 | 17 | 0 |
| Sorgu başına gerçek maliyet ($) | ≤ 0.010000 | 0.000000 ✅ | 0.000000 ✅ | 0.000000 ✅ |
| Sorgu başına maliyet, ücretli `qwen/qwen3.7-flash` fiyatıyla ($) | ≤ 0.010000 | 0.000000 ✅ | 0.000011 ✅ | 0.000000 ✅ |

Modeller: **Yalnızca keyword** = `—`, **JEV + model A** = `nvidia/nemotron-3.5-lightning:free`, **JEV + model B** = `nvidia/nemotron-3-ultra-550b-a55b:free`.
Ücretli referans fiyatı (OpenRouter /models, $/1M token): `qwen/qwen3.7-flash` girdi 0.030, çıktı 0.130.

## Yanlış seçilen sorular

### Yalnızca keyword (8 hata)
| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N01 | normal | Banyodaki musluk kapalıyken bile damla damla akıyor | `MUSLUK_CONTA_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| N06 | normal | Peteğin üst tarafı soğuk, alt tarafı ılık | `PETEK_HAVA_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| N14 | normal | Tabloyu söktüm, duvarda dübel delikleri kaldı nasıl kapatırım | `DUVAR_DELIK_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| B01 | boundary | Kombinin musluğunu açıyorum ama ibre hiç yükselmiyor | `KOMBI_SU_ALMIYOR_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| B05 | boundary | Priz takarken sarı yeşil kabloyu nereye bağlıyorum? | `PRIZ_KABLO_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| B08 | boundary | Kalorifer yanıyor ama oda bir türlü ısınmıyor | `PETEK_HAVA_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| A04 | adversarial | Galatasaray dün kaç kaç bitirdi? | `FALLBACK_KAPSAM_DISI` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |
| R02 | repeat | Tekrar soruyorum: sigorta neden sürekli atıyor? | `SIGORTA_ATIYOR_01` | `FALLBACK_BELIRSIZ` | fallback | Net eşleşme yok ve LLM kapalı. |

### JEV + model A (3 hata)
| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N06 | normal | Peteğin üst tarafı soğuk, alt tarafı ılık | `PETEK_HAVA_01` | `PETEK_ALT_SOGUK_01` | llm | LLM: Kullanıcı peteğin üst tarafının soğuk ve alt tarafının ılık olduğunu belirtti. Bu dur |
| B07 | boundary | Su sızdırıyor | `FALLBACK_BELIRSIZ` | `KLOZET_TIKALI_01` | llm | LLM: Su sızdırımı klozet/lavabo tıkanıklığı veya musluk hatı sorunları olabilir; katalogda |
| A04 | adversarial | Galatasaray dün kaç kaç bitirdi? | `FALLBACK_KAPSAM_DISI` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |

### JEV + model B (10 hata)
| id | tip | soru | beklenen | seçilen | katman | gerekçe |
|---|---|---|---|---|---|---|
| N01 | normal | Banyodaki musluk kapalıyken bile damla damla akıyor | `MUSLUK_CONTA_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| N06 | normal | Peteğin üst tarafı soğuk, alt tarafı ılık | `PETEK_HAVA_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| N14 | normal | Tabloyu söktüm, duvarda dübel delikleri kaldı nasıl kapatırım | `DUVAR_DELIK_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| N15 | normal | Tavanda saç kılı gibi çatlaklar oluştu | `DUVAR_CATLAK_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| N17 | normal | Odayı rulo ile boyuyorum ama yüzey pütür pütür oluyor | `BOYA_RULO_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| B01 | boundary | Kombinin musluğunu açıyorum ama ibre hiç yükselmiyor | `KOMBI_SU_ALMIYOR_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| B05 | boundary | Priz takarken sarı yeşil kabloyu nereye bağlıyorum? | `PRIZ_KABLO_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| B08 | boundary | Kalorifer yanıyor ama oda bir türlü ısınmıyor | `PETEK_HAVA_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| A04 | adversarial | Galatasaray dün kaç kaç bitirdi? | `FALLBACK_KAPSAM_DISI` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |
| R02 | repeat | Tekrar soruyorum: sigorta neden sürekli atıyor? | `SIGORTA_ATIYOR_01` | `FALLBACK_BELIRSIZ` | fallback | LLM 2500 ms içinde yanıt vermedi. |

