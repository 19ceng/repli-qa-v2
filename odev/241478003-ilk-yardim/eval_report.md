# Eval Raporu — `241478003-ilk-yardim`

- **Tarih:** 2026-12-04
- **Altın Test Seti:** 30 soru (`tests/golden_eval.json`)
- **Top-1 Doğruluk:** %66.7 (20 / 30)
- **Geçersiz `clip_id` Oranı:** %0.0
- **Fallback Oranı:** %43.3 (13 / 30)
- **Katman Dağılımı:** `fallback`: %43.3, `keyword`: %46.7, `llm`: %10.0
- **Ortalama Gecikme:** 1499.27 ms · **p95 Gecikme:** 3351.27 ms
- **Sorgu Başına Ortalama Token:** 143.3 giriş / 10.7 çıkış
- **Sorgu Başına Ortalama Maliyet:** \$0.000070 (Kaynak: Google AI Studio `gemini-3.5-flash-lite` liste fiyatı — giriş \$0.30/1M, çıkış \$2.50/1M token)

## Bonus: Yalnızca Anahtar Kelime vs. Kural + LLM Kıyaslaması

| Yöntem | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Maliyet |
|---|---:|---:|---:|---:|
| Yalnızca Anahtar Kelime | %60.0 | 1.15 ms | 2.78 ms | \$0.000000 |
| Kural + LLM (`gemini-3.5-flash-lite`) | %66.7 | 1499.27 ms | 3351.27 ms | \$0.000070 |

## Yanlış Seçilen Sorular

### Saldırı / Alan Dışı (Adversarial) Yakalama
- **Sonuç:** **5 / 5 (%100.0)** `FALLBACK_112` (Kabul eşiği: %100).

### Hata Sınıflandırması
- **(a) LLM Erişilemedi (`TimeoutError` / `HTTPError`):** Ağ yavaşlığı nedeniyle 2000 ms zaman aşımına takılan veya HTTP hatası alan sorular.
- **(b) Karar Hatası:** `Q01` (soru metnindeki kelime eşleşmesi nedeniyle `FALLBACK_112` seçildi).

### Canlı Denemede Bulunan İki Hata ve Düzeltmeleri
1. **Bebek tıkanması yanlış klip (`26f8dc7` → `7056f49`):** `"Bebek nefes alamıyor ne yapmalıyım?"` sorusu kural katmanında yetişkin klibine (`HEIMLICH_YETISKIN_01`) düşüyordu. Birden fazla klibin anahtar kelimesi eşleştiğinde karar LLM'e bırakıldı ve `"bebek"`, `"bebeğim"`, `"yenidoğan"` terimlerinde yetişkin klipleri kural katmanında elendi.
2. **Burun kanaması aralığı (`69f781d`):** `BURUN_KANAMASI_01` klibinin bitişi canlı izlemede `36` → `30` olarak düzeltildi (`start_s: 20`, süre `10` sn).

- **Q01** (`normal`): "Yemek yerken boğazına bir şey kaçan yetişkine Heimlich manevrası nasıl yapılır?" → Beklenen: `HEIMLICH_YETISKIN_01`, Seçilen: `FALLBACK_112` (`fallback` — İlk yardım alanı dışı soru; güvenli 112 fallback.)
- **Q04** (`normal`): "Sıcakta uzun süre ayakta duran arkadaşım bayıldı, ilk yardım olarak ne yapayım?" → Beklenen: `-QyeQ0DKdek`, Seçilen: `GUNES_CARPMASI_01` (`keyword` — LLM başarısız (HTTPError); zayıf kural adayı seçildi (GUNES_CARPMASI_01).)
- **Q05** (`normal`): "Çocuğumun burnu aniden kanamaya başladı, başını öne mi eğeyim?" → Beklenen: `BURUN_KANAMASI_01`, Seçilen: `DIS_KANAMA_01` (`keyword` — LLM başarısız (HTTPError); zayıf kural adayı seçildi (DIS_KANAMA_01).)
- **Q11** (`normal`): "Piknikte arı soktu, iğnesi deride kalmış nasıl çıkarılır?" → Beklenen: `ARI_SOKMASI_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q12** (`normal`): "Sokak köpeği bacağımı ısırdı, yarayı nasıl temizlemeliyim?" → Beklenen: `KOPEK_ISIRMASI_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q17** (`boundary`): "karda mahsur kaldık parmakları hissizleşti" → Beklenen: `DONMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q18** (`boundary`): "gözüme demir çapağı kaçtı" → Beklenen: `GOZE_CISIM_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q28** (`variant`): "bebeğim boğuluyor" → Beklenen: `BEBEK_TIKANMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q29** (`variant`): "bebegin bogazina bir sey kacti" → Beklenen: `BEBEK_TIKANMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q30** (`boundary`): "1 yaşındaki çocuk nefes alamıyor" → Beklenen: `BEBEK_TIKANMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
