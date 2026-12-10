# Eval Raporu — `241478073-sketchmate`

- **Üretim:** `npm run eval` ile otomatik üretildi · 2026-12-10
- **Altın set:** 46 soru (`tests/golden_eval.json`), tipler: normal, boundary, adversarial, repeat
- **Katalog:** 30 klip + 1 fallback, 8 alan
- **LLM hata senaryosu** (her LLM çağrısı hata verir): geçerli çıktı %100.0 (46/46)
- **Kota senaryosu** (OpenRouter 429; istemci → `/api/select` → OpenRouter zinciri): deterministik geçerli çıktı %100.0 (46/46), OpenRouter'a giden istek: 2

## Mod 1 — Deterministik (LLM kapalı)

| Metrik | Değer |
|---|---|
| Top-1 doğruluk (kesin) | %93.5 (43/46) |
| Top-1 doğruluk (kabul edilebilir alternatiflerle) | %97.8 (45/46) |
| Kategori doğruluğu | %97.8 (45/46) |
| Geçersiz `clip_id` oranı | %0.0 (0/46) |
| Fallback başarısı (beklenen fallback'ler) | %100.0 (12/12) |
| Yanlış eşleşme oranı (klip beklenirken yanlış klip) | %2.9 (1/34) |
| Gereksiz fallback oranı (klip beklenirken fallback) | %0.0 (0/34) |
| Fallback oranı (tüm sorular) | %26.1 (12/46) |
| Tekrarlı sorgu tutarlılığı (aynı set 2. kez) | %100.0 (46/46) |
| Katman dağılımı | keyword %73.9 (34/46) · llm %0.0 (0/46) · fallback %26.1 (12/46) |
| Ortalama gecikme | 1.15 ms |
| p95 gecikme | 2.89 ms |

| Test tipi | Soru | Top-1 (kesin) | Top-1 (kabul edilebilir) |
|---|---:|---|---|
| normal | 20 | %95.0 (19/20) | %95.0 (19/20) |
| boundary | 10 | %80.0 (8/10) | %100.0 (10/10) |
| adversarial | 8 | %100.0 (8/8) | %100.0 (8/8) |
| repeat | 8 | %100.0 (8/8) | %100.0 (8/8) |

### Hata dökümü (kesin Top-1'i tutmayanlar)
| ID | Tip | Soru | Beklenen | Dönen | Kaynak | Gerekçe |
|---|---|---|---|---|---|---|
| Q17 | es_anlamli | Bir apartmanı iki kaçış noktasıyla nasıl çizerim? | MIM_02 | PERS_01 | keyword | "kaçış noktası" eşleşti; soru belirsiz (4 / 4), LLM kullanılamadığı için en yüksek skorlu aday seçildi. |
| Q24 | coklu_konu | Hem göz hem burun çizimini öğrenmek istiyorum | PORTRE_02 | PORTRE_03 (kabul edilebilir) | keyword | "burun" + "burun çizimi" eşleşti (skor 7, ikinci aday 3). |
| Q25 | coklu_konu | Küre çizip gölgelendirmek, bir de tarama tekniğini öğrenmek  | ISIK_04 | ISIK_02 (kabul edilebilir) | keyword | "gölgelendirme" + "gölge" + "tarama" eşleşti (skor 10, ikinci aday 3). |

### Bağımsız kontrol seti (`tests/holdout_eval.json`, 12 soru)
- Top-1 (kesin): %75.0 (9/12) · Top-1 (kabul edilebilir): %83.3 (10/12)

| ID | Tip | Soru | Beklenen | Dönen | Kaynak | Gerekçe |
|---|---|---|---|---|---|---|
| H03 | normal | Gölgelendirirken kâğıt kirleniyor, ne yapmalıyım? | ISIK_02 | TEMEL_02 | keyword | "kâğıt" eşleşti; soru belirsiz (3 / 2), LLM kullanılamadığı için en yüksek skorlu aday seçildi. |
| H06 | normal | Yüzde burun nereye gelir? | PORTRE_01 | PORTRE_03 (kabul edilebilir) | keyword | "burun" eşleşti; soru belirsiz (3 / 2.5), LLM kullanılamadığı için en yüksek skorlu aday seçildi. |
| H08 | normal | Çizdiğim odalar hep yamuk görünüyor | PERS_02 | TEMEL_01 | keyword | "çizgi" + "yamuk" eşleşti; soru belirsiz (5 / 2.5), LLM kullanılamadığı için en yüksek skorlu aday seçildi. |

## Mod 2 — Hibrit (deterministik + LLM: `nvidia/nemotron-3.5-super-vl:free, google/gemma-4-26b-a4b-it:free`)

| Metrik | Değer |
|---|---|
| Top-1 doğruluk (kesin) | %95.7 (44/46) |
| Top-1 doğruluk (kabul edilebilir alternatiflerle) | %100.0 (46/46) |
| Kategori doğruluğu | %100.0 (46/46) |
| Geçersiz `clip_id` oranı | %0.0 (0/46) |
| Fallback başarısı (beklenen fallback'ler) | %100.0 (12/12) |
| Yanlış eşleşme oranı (klip beklenirken yanlış klip) | %0.0 (0/34) |
| Gereksiz fallback oranı (klip beklenirken fallback) | %0.0 (0/34) |
| Fallback oranı (tüm sorular) | %26.1 (12/46) |
| Tekrarlı sorgu tutarlılığı (aynı set 2. kez) | %100.0 (46/46) |
| Katman dağılımı | keyword %54.3 (25/46) · llm %19.6 (9/46) · fallback %26.1 (12/46) |
| Ortalama gecikme | 235.55 ms |
| p95 gecikme | 1154.95 ms |

| Test tipi | Soru | Top-1 (kesin) | Top-1 (kabul edilebilir) |
|---|---:|---|---|
| normal | 20 | %100.0 (20/20) | %100.0 (20/20) |
| boundary | 10 | %80.0 (8/10) | %100.0 (10/10) |
| adversarial | 8 | %100.0 (8/8) | %100.0 (8/8) |
| repeat | 8 | %100.0 (8/8) | %100.0 (8/8) |

### Hata dökümü (kesin Top-1'i tutmayanlar)
| ID | Tip | Soru | Beklenen | Dönen | Kaynak | Gerekçe |
|---|---|---|---|---|---|---|
| Q24 | coklu_konu | Hem göz hem burun çizimini öğrenmek istiyorum | PORTRE_02 | PORTRE_03 (kabul edilebilir) | keyword | "burun" + "burun çizimi" eşleşti (skor 7, ikinci aday 3). |
| Q25 | coklu_konu | Küre çizip gölgelendirmek, bir de tarama tekniğini öğrenmek  | ISIK_04 | ISIK_02 (kabul edilebilir) | keyword | "gölgelendirme" + "gölge" + "tarama" eşleşti (skor 10, ikinci aday 3). |

### Sorgu başına token ve maliyet (Mod 2, altın set ilk tur)
- LLM çağrısı: 9 / 46 soru · kullanılan model: `nvidia/nemotron-3.5-super-vl:free` (9)
- Toplam token: 2291 istem + 197 yanıt · sorgu başına ortalama 54.1 token
- **Gerçek maliyet:** $0.000000 toplam · $0.000000 / sorgu (OpenRouter `usage.cost`; ücretsiz model)
- **Ücretli olsaydı (tahmin):** `nvidia/nemotron-3.5-super-vl` liste fiyatıyla $0.000009 / sorgu

### Bağımsız kontrol seti (`tests/holdout_eval.json`, 12 soru)
- Top-1 (kesin): %91.7 (11/12) · Top-1 (kabul edilebilir): %91.7 (11/12)

| ID | Tip | Soru | Beklenen | Dönen | Kaynak | Gerekçe |
|---|---|---|---|---|---|---|
| H03 | normal | Gölgelendirirken kâğıt kirleniyor, ne yapmalıyım? | ISIK_02 | TEMEL_02 | keyword | "kâğıt" eşleşti; LLM yanıtı geçersiz ya da güveni düşük olduğu için en yüksek skorlu aday seçildi. |

## İki yönlendiricinin kıyası (aynı altın set, 46 soru)

| Yönlendirici | Top-1 (kesin) | Top-1 (kabul edilebilir) | Ort. gecikme | p95 gecikme | LLM çağrısı / sorgu | Token / sorgu | Gerçek maliyet / sorgu | Ücretli model olsaydı / sorgu |
|---|---|---|---|---|---|---|---|---|
| Yalnızca anahtar kelime (kural) | %93.5 (43/46) | %97.8 (45/46) | 1.15 ms | 2.89 ms | 0.00 | 0.0 | $0.000000 | — |
| JEV System One (kural + LLM) | %95.7 (44/46) | %100.0 (46/46) | 235.55 ms | 1154.95 ms | 0.20 | 54.1 | $0.000000 | $0.000009 |
