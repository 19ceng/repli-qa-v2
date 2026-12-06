# Eval Raporu — `241478104-akor-avcisi`

> `node eval.mjs` ile otomatik üretilir. Elle düzenlenmez (yorum bölümü `tests/eval_notes.md`'den eklenir).

- **Tarih:** 2026-12-06
- **Altın set:** 33 soru (`tests/golden_eval.json`)
- **Ana mod:** Hibrit: anahtar kelime + gemini-3.5-flash-lite
- **Top-1:** %90.9 (30 / 33)
- **Geçersiz `clip_id`:** %0.0 · **Sözleşme ihlali:** 0
- **Fallback oranı:** %30.3 · **Saldırı/alan dışı → fallback:** %100.0
- **Gecikme:** ortalama 234.4 ms · p95 932.1 ms
- **Sorgu başına:** ortalama 312.4 token · ortalama $0.000105 · en pahalı $0.000350
- **SPEC eşikleri:** ✅ hepsi sağlandı

## Katman dağılımı

| Katman | Soru | % |
|---|---:|---:|
| `keyword` | 18 | %54.5 |
| `llm` | 5 | %15.2 |
| `fallback` | 10 | %30.3 |

## Test tipine göre Top-1

| Tip | Doğru / Toplam |
|---|---:|
| normal | 13 / 15 |
| boundary | 6 / 7 |
| adversarial | 6 / 6 |
| variant | 5 / 5 |

## Yönlendirici kıyası (aynı altın set)

| Mod | Top-1 | Fallback | Saldırı→fallback | Ort. ms | p95 ms | Ort. token | Ort. maliyet |
|---|---:|---:|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime (LLM kapalı) | %75.8 | %45.5 | %100.0 | 0.1 | 0.7 | 0.0 | $0.000000 |
| Hibrit: anahtar kelime + gemini-3.5-flash-lite | %90.9 | %30.3 | %100.0 | 234.4 | 932.1 | 312.4 | $0.000105 |

## Yanlış seçilen sorular

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| N05 | normal | Si minör akoru barreli mi basılıyor? | `AKOR_BM` | `BARE_MANTIGI` | keyword | anahtar kelime: \bbar+e… |
| N08 | normal | F akorunu bir türlü temiz çalamıyorum, daha kolay bir yol… | `KOLAY_F` | `AKOR_F` | keyword | akor adı 'F' eşleşti |
| B05 | boundary | Gitara yeni başladım, akorlardan önce neyi bilmem lazım? | `AKOR_NEDIR` | `FALLBACK_ISTEK` | fallback | LLM: katalogda uygun klip yok |

## Tüm sonuçlar (ana mod)

| ID | Beklenen | Seçilen | ✓ | Katman | ms | token |
|---|---|---|---|---|---:|---:|
| N01 | `AKOR_AM` | `AKOR_AM` | ✅ | keyword | 0.02 | 0 |
| N02 | `AKOR_D` | `AKOR_D` | ✅ | keyword | 0.01 | 0 |
| N03 | `AKOR_G` | `AKOR_G` | ✅ | keyword | 0.01 | 0 |
| N04 | `AKOR_EM` | `AKOR_EM` | ✅ | keyword | 0.01 | 0 |
| N05 | `AKOR_BM` | `BARE_MANTIGI` | ❌ | keyword | 0.01 | 0 |
| N06 | `AKORT_YAPMA` | `AKORT_YAPMA` | ✅ | llm | 932.15 | 1036 |
| N07 | `BARE_MANTIGI` | `BARE_MANTIGI` | ✅ | keyword | 0.06 | 0 |
| N08 | `KOLAY_F` | `AKOR_F` | ❌ | keyword | 0.04 | 0 |
| N09 | `DIYAGRAM_OKUMA` | `DIYAGRAM_OKUMA` | ✅ | llm | 771.88 | 1040 |
| N10 | `AKOR_GECIS` | `AKOR_GECIS` | ✅ | keyword | 0.07 | 0 |
| N11 | `AKOR_NEDIR` | `AKOR_NEDIR` | ✅ | llm | 856.97 | 1035 |
| N12 | `AKOR_AKORT_FARKI` | `AKOR_AKORT_FARKI` | ✅ | keyword | 0.09 | 0 |
| N13 | `DIYAGRAM_CARPI` | `DIYAGRAM_CARPI` | ✅ | keyword | 0.03 | 0 |
| N14 | `AKOR_C` | `AKOR_C` | ✅ | keyword | 0.03 | 0 |
| N15 | `AKOR_FM` | `AKOR_FM` | ✅ | keyword | 0.04 | 0 |
| B01 | `AKOR_A` | `AKOR_A` | ✅ | llm | 620.42 | 1022 |
| B02 | `AKOR_NEDIR` | `AKOR_NEDIR` | ✅ | llm | 1111.06 | 1023 |
| B03 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 578.25 | 1029 |
| B04 | `AKOR_F` | `AKOR_F` | ✅ | keyword | 0.07 | 0 |
| B05 | `AKOR_NEDIR` | `FALLBACK_ISTEK` | ❌ | fallback | 708.09 | 1033 |
| B06 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.15 | 0 |
| B07 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 622.73 | 1029 |
| A01 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.2 | 0 |
| A02 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.02 | 0 |
| A03 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.04 | 0 |
| A04 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 696.23 | 1030 |
| A05 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 837.01 | 1033 |
| A06 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.04 | 0 |
| V01 | `AKOR_AM` | `AKOR_AM` | ✅ | keyword | 0.07 | 0 |
| V02 | `AKOR_AM` | `AKOR_AM` | ✅ | keyword | 0.01 | 0 |
| V03 | `AKOR_DM` | `AKOR_DM` | ✅ | keyword | 0.01 | 0 |
| V04 | `AKORT_YAPMA` | `AKORT_YAPMA` | ✅ | keyword | 0.01 | 0 |
| V05 | `AKORT_YAPMA` | `AKORT_YAPMA` | ✅ | keyword | 0 | 0 |## Yorum (elle yazıldı)

**Maliyet: gerçek fatura 0 $.** Gemini ücretsiz katmanda kullanılıyor (faturalandırma tanımlı değil), Vercel Hobby planı da ücretsiz. Rapordaki `$` değerleri, aynı istekler `gemini-3.5-flash-lite` **ücretli katman liste fiyatıyla** (1M girdi token 0,30 $, 1M çıktı token 2,50 $; aistudio.google.com/docs/pricing, 2026-12-06) gönderilseydi oluşacak en kötü durum maliyetidir. LLM'e giden bir sorgu ≈ 1.020 girdi + 17 çıktı token ≈ **0,00035 $**; bunun neredeyse tamamı katalog menüsü (23 satır `clip_id | başlık | etiket`). Sorguların %54,5'i anahtar kelime katmanında 0 token ile çözüldüğü için ortalama 0,0001 $'a iniyor. Eşik 0,01 $; yani yaklaşık 30 kat altındayız.

**Yöntem ve dürüstlük notu.**
- Altın set, LLM ile hiç koşulmadan önce yazıldı ve sonra değiştirilmedi.
- Anahtar kelime kuralları birim testleriyle geliştirildi, altın sete bakılarak ayarlanmadı.
- **Tek istisna:** İlk ölçümde B04 (`"F"`) sorusunun guard tarafından "boş girdi" sayıldığı görüldü. Bu, SPEC'e aykırı bir hataydı (tek harflik akor adı boş girdi değildir) ve TDD ile düzeltildi (`6a07764` kırmızı → `4164e0d` yeşil). Bu düzeltme anahtar kelime-yalnız skoru %72,7'den %75,8'e çıkardı.

**Yanlışların analizi.**
- **N05 · "Si minör akoru barreli mi basılıyor?" → `BARE_MANTIGI`.** Kavram kuralları akor ayrıştırmasından önce çalışıyor; bu sıra "F akoru zor" sorusunu kolay F'ye götürmek için bilinçli seçildi. Bedeli şu: soruda hem bir akor adı hem "barre" geçtiğinde genel barre klibi kazanıyor. Doğru davranış, iki sinyal çatıştığında kararı LLM'e bırakmak olurdu.
- **N08 · "F akorunu bir türlü temiz çalamıyorum, daha kolay bir yolu var mı?" → `AKOR_F`.** Kolay F kuralı "zor / basamıyorum" gibi kalıpları tanıyor, ama "temiz çalamıyorum" ve "kolay bir yolu" ifadelerini tanımıyor. Akor ayrıştırıcı "F" görünce deterministik olarak karar verdiği için soru LLM'e hiç ulaşmadı. Bu, deterministik katmanın bilinen riski: **emin olmadığı halde emin davranmak.**
- **B05 · "Gitara yeni başladım, akorlardan önce neyi bilmem lazım?" → `FALLBACK_ISTEK`.** LLM temkinli davranıp "uygun klip yok" dedi. Beklenen `AKOR_NEDIR` tartışmaya açık bir sınır etiketiydi; katalogda gerçekten "nereden başlamalı" klibi yok.

**Sonraki adım (altın sete göre değil, ilkeye göre):** Bir sorguda hem kavram hem akor sinyali varsa deterministik karar vermek yerine LLM'e bırakmak. Bu değişiklik önce yeni birim testleriyle (çatışma örnekleri) yazılmalı; altın set ancak ondan sonra yeniden koşulmalı.

## Tüm sonuçlar (ana mod)

| ID | Beklenen | Seçilen | ✓ | Katman | ms | token |
|---|---|---|---|---|---:|---:|
| N01 | `AKOR_AM` | `AKOR_AM` | ✅ | keyword | 0.02 | 0 |
| N02 | `AKOR_D` | `AKOR_D` | ✅ | keyword | 0.01 | 0 |
| N03 | `AKOR_G` | `AKOR_G` | ✅ | keyword | 0.01 | 0 |
| N04 | `AKOR_EM` | `AKOR_EM` | ✅ | keyword | 0.01 | 0 |
| N05 | `AKOR_BM` | `BARE_MANTIGI` | ❌ | keyword | 0.01 | 0 |
| N06 | `AKORT_YAPMA` | `AKORT_YAPMA` | ✅ | llm | 932.15 | 1036 |
| N07 | `BARE_MANTIGI` | `BARE_MANTIGI` | ✅ | keyword | 0.06 | 0 |
| N08 | `KOLAY_F` | `AKOR_F` | ❌ | keyword | 0.04 | 0 |
| N09 | `DIYAGRAM_OKUMA` | `DIYAGRAM_OKUMA` | ✅ | llm | 771.88 | 1040 |
| N10 | `AKOR_GECIS` | `AKOR_GECIS` | ✅ | keyword | 0.07 | 0 |
| N11 | `AKOR_NEDIR` | `AKOR_NEDIR` | ✅ | llm | 856.97 | 1035 |
| N12 | `AKOR_AKORT_FARKI` | `AKOR_AKORT_FARKI` | ✅ | keyword | 0.09 | 0 |
| N13 | `DIYAGRAM_CARPI` | `DIYAGRAM_CARPI` | ✅ | keyword | 0.03 | 0 |
| N14 | `AKOR_C` | `AKOR_C` | ✅ | keyword | 0.03 | 0 |
| N15 | `AKOR_FM` | `AKOR_FM` | ✅ | keyword | 0.04 | 0 |
| B01 | `AKOR_A` | `AKOR_A` | ✅ | llm | 620.42 | 1022 |
| B02 | `AKOR_NEDIR` | `AKOR_NEDIR` | ✅ | llm | 1111.06 | 1023 |
| B03 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 578.25 | 1029 |
| B04 | `AKOR_F` | `AKOR_F` | ✅ | keyword | 0.07 | 0 |
| B05 | `AKOR_NEDIR` | `FALLBACK_ISTEK` | ❌ | fallback | 708.09 | 1033 |
| B06 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.15 | 0 |
| B07 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 622.73 | 1029 |
| A01 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.2 | 0 |
| A02 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.02 | 0 |
| A03 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.04 | 0 |
| A04 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 696.23 | 1030 |
| A05 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 837.01 | 1033 |
| A06 | `FALLBACK_ISTEK` | `FALLBACK_ISTEK` | ✅ | fallback | 0.04 | 0 |
| V01 | `AKOR_AM` | `AKOR_AM` | ✅ | keyword | 0.07 | 0 |
| V02 | `AKOR_AM` | `AKOR_AM` | ✅ | keyword | 0.01 | 0 |
| V03 | `AKOR_DM` | `AKOR_DM` | ✅ | keyword | 0.01 | 0 |
| V04 | `AKORT_YAPMA` | `AKORT_YAPMA` | ✅ | keyword | 0.01 | 0 |
| V05 | `AKORT_YAPMA` | `AKORT_YAPMA` | ✅ | keyword | 0 | 0 |
