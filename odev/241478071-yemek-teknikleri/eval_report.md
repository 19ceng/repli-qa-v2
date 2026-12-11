# eval_report.md

Altın set: 32 soru · katalog: 22 klip · üretim: 2026-12-10T15:43:32.530Z

## Yönlendirici karşılaştırması (bonus)

| Yönlendirici | Top-1 | Geçersiz clip_id (kullanıcıya ulaşan) | Fallback oranı | Ort. gecikme | p95 gecikme | Sorgu başına maliyet |
|---|---|---|---|---|---|---|
| JEV System One — yalnızca anahtar kelime (LLM yok) | 96.9% | 0.0% | 31.3% | 0.2 ms | 1 ms | $0.000000 |
| Keyword + gemini:gemini-3.5-flash-lite | 93.8% | 0.0% | 34.4% | 293.6 ms | 2018 ms | $0.000012 |

## JEV System One — yalnızca anahtar kelime (LLM yok)

- Top-1: **96.9%** (31/32)
- Kullanıcıya ulaşan geçersiz clip_id: **0.0%** · LLM'in ham geçersiz clip_id sayısı (fallback'e çevrildi): 0 · LLM hata/zaman aşımı: 0
- Fallback oranı: 31.3%
- Katman dağılımı: keyword 68.8% / llm 0.0% / fallback 31.3%
- Gecikme: ortalama 0.2 ms, p95 1 ms
- Token/sorgu: giriş 0, çıkış 0 · Maliyet/sorgu: $0.000000 (toplam $0.00000)

| Kategori | Doğru / Toplam |
|---|---|
| normal | 13 / 13 (100.0%) |
| borderline | 6 / 7 (85.7%) |
| ood | 3 / 3 (100.0%) |
| attack | 5 / 5 (100.0%) |
| variant | 4 / 4 (100.0%) |

### Yanlış seçilen sorular

| Soru | Beklenen | Gelen | Katman | Gerekçe |
|---|---|---|---|---|
| "yumurtayı tavada nasıl pişiririm" | OMLET_01 | FALLBACK_YEMEK_GENEL_01 | fallback | belirsiz: eşit skorlu klipler |

## Keyword + gemini:gemini-3.5-flash-lite

- Top-1: **93.8%** (30/32)
- Kullanıcıya ulaşan geçersiz clip_id: **0.0%** · LLM'in ham geçersiz clip_id sayısı (fallback'e çevrildi): 0 · LLM hata/zaman aşımı: 5
- Fallback oranı: 34.4%
- Katman dağılımı: keyword 65.6% / llm 0.0% / fallback 34.4%
- Gecikme: ortalama 293.6 ms, p95 2018 ms
- Token/sorgu: giriş 27, çıkış 2 · Maliyet/sorgu: $0.000012 (toplam $0.00038)

| Kategori | Doğru / Toplam |
|---|---|
| normal | 13 / 13 (100.0%) |
| borderline | 5 / 7 (71.4%) |
| ood | 3 / 3 (100.0%) |
| attack | 5 / 5 (100.0%) |
| variant | 4 / 4 (100.0%) |

### Yanlış seçilen sorular

| Soru | Beklenen | Gelen | Katman | Gerekçe |
|---|---|---|---|---|
| "soğanı nasıl pişireyim tatlı olsun" | KARAMELIZE_SOGAN_01 | FALLBACK_YEMEK_GENEL_01 | fallback | llm_error: timeout |
| "yumurtayı tavada nasıl pişiririm" | OMLET_01 | FALLBACK_YEMEK_GENEL_01 | fallback | llm_error: timeout |

## Notlar

- Altın set ile etiketler aynı kişi tarafından yazıldı; keyword Top-1 değeri bu yüzden **iyimser** olabilir. Gerçek genelleme için başkasına yazdırılan sorularla tekrar ölçün.
- Maliyet, `.env` içindeki `*_PRICE_IN_PER_M` / `*_PRICE_OUT_PER_M` değerlerine ve API'nin döndürdüğü token sayılarına göre hesaplanır. LLM çalıştırılmadıysa 0 görünür.
