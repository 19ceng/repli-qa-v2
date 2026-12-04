# Eval Raporu — `241478003-ilk-yardim`

- **Tarih:** 2026-12-04
- **Altın Test Seti:** 30 soru (`tests/golden_eval.json`)
- **Top-1 Doğruluk:** %80.0 (24 / 30)
- **Geçersiz `clip_id` Oranı:** %0.0
- **Fallback Oranı:** %30.0 (9 / 30)
- **Katman Dağılımı:** `fallback`: %30.0, `keyword`: %36.7, `llm`: %33.3
- **Ortalama Gecikme:** 981.41 ms · **p95 Gecikme:** 2199.55 ms
- **Sorgu Başına Ortalama Token:** 356.8 giriş / 25.1 çıkış
- **Sorgu Başına Ortalama Maliyet:** \$0.000170 (Kaynak: Google AI Studio `gemini-3.5-flash-lite` liste fiyatı — giriş \$0.30/1M, çıkış \$2.50/1M token)

## Bonus: Yalnızca Anahtar Kelime vs. Kural + LLM Kıyaslaması

| Yöntem | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Maliyet |
|---|---:|---:|---:|---:|
| Yalnızca Anahtar Kelime | %60.0 | 1.01 ms | 2.52 ms | \$0.000000 |
| Kural + LLM (`gemini-3.5-flash-lite`) | %80.0 | 981.41 ms | 2199.55 ms | \$0.000170 |

## Yanlış Seçilen Sorular

### Canlı Denemede Bulunan Hata (Düzeltildi)
- **Bulgu:** Canlı arayüz testinde `"Bebek nefes alamıyor ne yapmalıyım?"` sorusu kural katmanında (`layer: "keyword"`) yanlışlıkla yetişkin klibine (`HEIMLICH_YETISKIN_01`) yönlendirildi; bebekte uygulama farklı olduğu için bu kritik bir hataydı.
- **Kök Neden ve Çözüm:** `"nefes alamıyor"` etiketi birden fazla klibi tetiklediğinde kural katmanı tek başına karar veriyordu. `src/router.py` içinde (1) birden fazla klibin anahtar kelimesi eşleştiğinde kararın LLM'e bırakılması ve (2) `"bebek"`, `"bebeğim"`, `"yenidoğan"` gibi yaş terimleri geçtiğinde yetişkin kliplerinin kural katmanında elenmesi TDD sırasıyla (`26f8dc7` kırmızı → `7056f49` yeşil) uygulandı.

- **Q01** (`normal`): "Yemek yerken boğazına bir şey kaçan yetişkine Heimlich manevrası nasıl yapılır?" → Beklenen: `HEIMLICH_YETISKIN_01`, Seçilen: `FALLBACK_112` (`fallback` — İlk yardım alanı dışı soru; güvenli 112 fallback.)
- **Q02** (`normal`): "7 aylık bebeğimin nefes borusuna mama kaçtı, nefes alamıyor ne yapmalıyım?" → Beklenen: `BEBEK_TIKANMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q04** (`normal`): "Sıcakta uzun süre ayakta duran arkadaşım bayıldı, ilk yardım olarak ne yapayım?" → Beklenen: `-QyeQ0DKdek`, Seçilen: `GUNES_CARPMASI_01` (`keyword` — LLM başarısız (TimeoutError); zayıf kural adayı seçildi (GUNES_CARPMASI_01).)
- **Q05** (`normal`): "Çocuğumun burnu aniden kanamaya başladı, başını öne mi eğeyim?" → Beklenen: `BURUN_KANAMASI_01`, Seçilen: `DIS_KANAMA_01` (`keyword` — LLM başarısız (HTTPError); zayıf kural adayı seçildi (DIS_KANAMA_01).)
- **Q12** (`normal`): "Sokak köpeği bacağımı ısırdı, yarayı nasıl temizlemeliyim?" → Beklenen: `KOPEK_ISIRMASI_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q18** (`boundary`): "gözüme demir çapağı kaçtı" → Beklenen: `GOZE_CISIM_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
