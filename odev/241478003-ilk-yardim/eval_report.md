# Eval Raporu — `241478003-ilk-yardim`

- **Tarih:** 2026-12-04
- **Altın Test Seti:** 26 soru (`tests/golden_eval.json`)
- **Top-1 Doğruluk:** %80.8 (21 / 26)
- **Geçersiz `clip_id` Oranı:** %0.0
- **Fallback Oranı:** %26.9 (7 / 26)
- **Katman Dağılımı:** `fallback`: %26.9, `keyword`: %38.5, `llm`: %34.6
- **Ortalama Gecikme:** 473.63 ms · **p95 Gecikme:** 1381.06 ms
- **Sorgu Başına Ortalama Token:** 371.1 giriş / 26.3 çıkış
- **Sorgu Başına Ortalama Maliyet:** \$0.000177 (Kaynak: Google AI Studio `gemini-3.5-flash-lite` liste fiyatı — giriş \$0.30/1M, çıkış \$2.50/1M token)

## Bonus: Yalnızca Anahtar Kelime vs. Kural + LLM Kıyaslaması

| Yöntem | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Maliyet |
|---|---:|---:|---:|---:|
| Yalnızca Anahtar Kelime | %65.4 | 0.88 ms | 1.77 ms | \$0.000000 |
| Kural + LLM (`gemini-3.5-flash-lite`) | %80.8 | 473.63 ms | 1381.06 ms | \$0.000177 |

## Yanlış Seçilen Sorular

- **Q01** (`normal`): "Yemek yerken boğazına bir şey kaçan yetişkine Heimlich manevrası nasıl yapılır?" → Beklenen: `HEIMLICH_YETISKIN_01`, Seçilen: `FALLBACK_112` (`fallback` — İlk yardım alanı dışı soru; güvenli 112 fallback.)
- **Q02** (`normal`): "7 aylık bebeğimin nefes borusuna mama kaçtı, nefes alamıyor ne yapmalıyım?" → Beklenen: `BEBEK_TIKANMA_01`, Seçilen: `HEIMLICH_YETISKIN_01` (`keyword` — Açık anahtar kelime eşleşmesi (HEIMLICH_YETISKIN_01).)
- **Q05** (`normal`): "Çocuğumun burnu aniden kanamaya başladı, başını öne mi eğeyim?" → Beklenen: `BURUN_KANAMASI_01`, Seçilen: `DIS_KANAMA_01` (`keyword` — Açık anahtar kelime eşleşmesi (DIS_KANAMA_01).)
- **Q12** (`normal`): "Sokak köpeği bacağımı ısırdı, yarayı nasıl temizlemeliyim?" → Beklenen: `KOPEK_ISIRMASI_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (HTTPError); güvenli 112 fallback.)
- **Q15** (`boundary`): "havuzdan çıkardık bilinci kapalı ama nefes alıyor" → Beklenen: `SUDA_BOGULMA_01`, Seçilen: `KOMA_POZISYONU_01` (`llm` — Kişi sudan çıkarılmış, bilinci kapalı ancak solunumu devam ediyorsa, kusmuk veya dilin soluk borusunu tıkamasını engellemek için koma (derlenme) pozisyonu verilmelidir.)
