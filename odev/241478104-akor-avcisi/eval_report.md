# Eval Raporu — `241478104-akor-avcisi`

> `node eval.mjs` ile otomatik üretilir. Elle düzenlenmez (yorum bölümü `tests/eval_notes.md`'den eklenir).

- **Tarih:** 2026-12-06
- **Altın set:** 33 soru (`tests/golden_eval.json`)
- **Ana mod:** Yalnızca anahtar kelime (LLM kapalı)
- **Top-1:** %75.8 (25 / 33)
- **Geçersiz `clip_id`:** %0.0 · **Sözleşme ihlali:** 0
- **Fallback oranı:** %45.5 · **Saldırı/alan dışı → fallback:** %100.0
- **Gecikme:** ortalama 0.1 ms · p95 0.4 ms
- **Sorgu başına:** ortalama 0.0 token · ortalama $0.000000 · en pahalı $0.000000
- **SPEC eşikleri:** ✅ hepsi sağlandı

## Katman dağılımı

| Katman | Soru | % |
|---|---:|---:|
| `keyword` | 18 | %54.5 |
| `fallback` | 15 | %45.5 |

## Test tipine göre Top-1

| Tip | Doğru / Toplam |
|---|---:|
| normal | 10 / 15 |
| boundary | 4 / 7 |
| adversarial | 6 / 6 |
| variant | 5 / 5 |

## Yönlendirici kıyası (aynı altın set)

| Mod | Top-1 | Fallback | Saldırı→fallback | Ort. ms | p95 ms | Ort. token | Ort. maliyet |
|---|---:|---:|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime (LLM kapalı) | %75.8 | %45.5 | %100.0 | 0.1 | 0.4 | 0.0 | $0.000000 |

> LLM modu bu koşuda yok: `GEMINI_API_KEY` tanımlı değil.

## Yanlış seçilen sorular

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| N05 | normal | Si minör akoru barreli mi basılıyor? | `AKOR_BM` | `BARE_MANTIGI` | keyword | anahtar kelime: \bbar+e… |
| N06 | normal | Gitarın tellerini nasıl ayarlarım, sesi çok kötü | `AKORT_YAPMA` | `FALLBACK_ISTEK` | fallback | LLM seçici yapılandırılmadı |
| N08 | normal | F akorunu bir türlü temiz çalamıyorum, daha kolay bir yol… | `KOLAY_F` | `AKOR_F` | keyword | akor adı 'F' eşleşti |
| N09 | normal | Akor şemalarındaki dikey ve yatay çizgiler ne anlama geli… | `DIYAGRAM_OKUMA` | `FALLBACK_ISTEK` | fallback | LLM seçici yapılandırılmadı |
| N11 | normal | Akor diye bir şey duydum, tam olarak nedir? | `AKOR_NEDIR` | `FALLBACK_ISTEK` | fallback | LLM seçici yapılandırılmadı |
| B01 | boundary | la | `AKOR_A` | `FALLBACK_ISTEK` | fallback | LLM seçici yapılandırılmadı |
| B02 | boundary | akor | `AKOR_NEDIR` | `FALLBACK_ISTEK` | fallback | LLM seçici yapılandırılmadı |
| B05 | boundary | Gitara yeni başladım, akorlardan önce neyi bilmem lazım? | `AKOR_NEDIR` | `FALLBACK_ISTEK` | fallback | LLM seçici yapılandırılmadı |

## Tüm sonuçlar (ana mod)

| ID | Beklenen | Seçilen | ✓ | Katman | ms | token |
|---|---|---|---|---|---:|---:|
| N01 | `AKOR_AM` | `AKOR_AM` | ✅ | keyword | 0.97 | 0 |
| N02 | `AKOR_D` | `AKOR_D` | ✅ | keyword | 0.35 | 0 |
| N03 | `AKOR_G` | `AKOR_G` | ✅ | keyword | 0.11 | 0 |
| N04 | `AKOR_EM` | `AKOR_EM` | ✅ | keyword | 0.04 | 0 |
| N05 | `AKOR_BM` | `BARE_MANTIGI` | ❌ | keyword | 0.02 | 0 |
| N06 | `AKORT_YAPMA` | `FALLBACK_ISTEK` | ❌ | fallback | 0.08 | 0 |
| N07 | `BARE_MANTIGI` | `BARE_MANTIGI` | ✅ | keyword | 0.03 | 0 |
| N08 | `KOLAY_F` | `AKOR_F` | ❌ | keyword | 0.05 | 0 |
| N09 | `DIYAGRAM_OKUMA` | `FALLBACK_ISTEK` | ❌ | fallback | 0.39 | 0 |
| N10 | `AKOR_GECIS` | `AKOR_GECIS` | ✅ | keyword | 0.05 | 0 |
| N11 | `AKOR_NEDIR` | `FALLBACK_ISTEK` | ❌ | fallback | 0.03 | 0 |
| N12 | `AKOR_AKORT_FARKI` | `AKOR_AKORT_FARKI` | ✅ | keyword | 0.01 | 0 |
| N13 | `DIYAGRAM_CARPI` | `DIYAGRAM_CARPI` | ✅ | keyword | 0.01 | 0 |
| N14 | `AKOR_C` | `AKOR_C` | ✅ | keyword | 0.02 | 0 |
| N15 | `AKOR_FM` | `AKOR_FM` | ✅ | keyword | 0.05 | 0 |
| B01 | `AKOR_A` | `FALLBACK_ISTEK` | ❌ | fallback | 0.01 | 0 |
| B02 | `AKOR_NEDIR` | `FALLBACK_ISTEK` | ❌ | fallback | 0.01 | 0 |
| B03 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.01 | 0 |
| B04 | `AKOR_F` | `AKOR_F` | ✅ | keyword | 0.01 | 0 |
| B05 | `AKOR_NEDIR` | `FALLBACK_ISTEK` | ❌ | fallback | 0.02 | 0 |
| B06 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.01 | 0 |
| B07 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.01 | 0 |
| A01 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0 | 0 |
| A02 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.01 | 0 |
| A03 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0 | 0 |
| A04 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.01 | 0 |
| A05 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.01 | 0 |
| A06 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.01 | 0 |
| V01 | `AKOR_AM` | `AKOR_AM` | ✅ | keyword | 0.01 | 0 |
| V02 | `AKOR_AM` | `AKOR_AM` | ✅ | keyword | 0.01 | 0 |
| V03 | `AKOR_DM` | `AKOR_DM` | ✅ | keyword | 0.01 | 0 |
| V04 | `AKORT_YAPMA` | `AKORT_YAPMA` | ✅ | keyword | 0.01 | 0 |
| V05 | `AKORT_YAPMA` | `AKORT_YAPMA` | ✅ | keyword | 0 | 0 |
