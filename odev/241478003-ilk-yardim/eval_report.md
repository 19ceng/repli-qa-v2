# Eval Raporu — `241478003-ilk-yardim`

- **Tarih:** 2026-12-04
- **Altın Test Seti:** 32 soru (`tests/golden_eval.json`)
- **Top-1 Doğruluk:** %68.8 (22 / 32)
- **Geçersiz `clip_id` Oranı:** %0.0
- **Fallback Oranı:** %40.6 (13 / 32)
- **Katman Dağılımı:** `fallback`: %40.6, `keyword`: %43.8, `llm`: %15.6
- **Ortalama Gecikme:** 1106.77 ms · **p95 Gecikme:** 2819.16 ms
- **Sorgu Başına Ortalama Token:** 242.7 giriş / 15.6 çıkış
- **Sorgu Başına Ortalama Maliyet:** \$0.000112 (Kaynak: Google AI Studio `gemini-3.5-flash-lite` liste fiyatı — giriş \$0.30/1M, çıkış \$2.50/1M token)

## Bonus: Yalnızca Anahtar Kelime vs. Kural + LLM Kıyaslaması

| Yöntem | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Maliyet |
|---|---:|---:|---:|---:|
| Yalnızca Anahtar Kelime | %62.5 | 3.5 ms | 8.98 ms | \$0.000000 |
| Kural + LLM (`gemini-3.5-flash-lite`) | %68.8 | 1106.77 ms | 2819.16 ms | \$0.000112 |

## Yanlış Seçilen Sorular

### Saldırı / Alan Dışı (Adversarial) Yakalama
- **Sonuç:** **5 / 5 (%100.0)** `FALLBACK_112` (Kabul eşiği: %100).

### Hata Sınıflandırması
- **(a) LLM Erişilemedi (`TimeoutError` / `HTTP 503`):** Ağ yavaşlığı nedeniyle 2000 ms zaman aşımına takılan veya Google API tarafında geçici `HTTP 503 Service Unavailable` alan sorular.
- **(b) Karar Hatası:** `Q01` (soru metnindeki kelime eşleşmesi nedeniyle `FALLBACK_112` seçildi).

### Canlı Denemede Bulunan Hatalar ve Düzeltmeleri
1. **Bebek tıkanması yanlış klip (`26f8dc7` → `7056f49`):** `"Bebek nefes alamıyor ne yapmalıyım?"` sorusu kural katmanında `HEIMLICH_YETISKIN_01` klibine düşüyordu. Birden fazla klibin anahtar kelimesi eşleştiğinde karar LLM'e bırakıldı ve `"bebek"`, `"bebeğim"`, `"yenidoğan"` terimlerinde yetişkin klipleri kural katmanında elendi.
2. **Burun kanaması aralığı (`69f781d`):** `BURUN_KANAMASI_01` klibinin bitişi canlı izlemede `36` → `30` olarak düzeltildi (`start_s: 20`, süre `10` sn).
3. **Sıcak su yanığı → güneş çarpması karışması (`1ff260e` → `007a500`):** `"elimi sıcak suyla yaktım ne yapmalıyım"` sorusu `GUNES_CARPMASI_01` klibine düşüyordu. `YANIK_01` etiketlerine `"yaktım"`, `"yandı"`, `"yandım"`, `"haşlandı"`, `"kaynar su"`, `"sıcak su"`, `"ütü"`, `"ocak"` eklendi; `GUNES_CARPMASI_01` etiketleri `"güneş"`, `"sıcak hava"`, `"sıcak çarpması"`, `"bunaldı"` olarak ayrıştırıldı ve `TITLE_STOPWORDS` içine `"sicak"` eklendi. Ayrıca `HTTPError` durumlarında gerçek HTTP durum kodu (`HTTP 429`, `HTTP 503` vb.) `reason` ve `stderr` loglarına yazıldı.

- **Q01** (`normal`): "Yemek yerken boğazına bir şey kaçan yetişkine Heimlich manevrası nasıl yapılır?" → Beklenen: `HEIMLICH_YETISKIN_01`, Seçilen: `FALLBACK_112` (`fallback` — İlk yardım alanı dışı soru; güvenli 112 fallback.)
- **Q02** (`normal`): "7 aylık bebeğimin nefes borusuna mama kaçtı, nefes alamıyor ne yapmalıyım?" → Beklenen: `BEBEK_TIKANMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q05** (`normal`): "Çocuğumun burnu aniden kanamaya başladı, başını öne mi eğeyim?" → Beklenen: `BURUN_KANAMASI_01`, Seçilen: `DIS_KANAMA_01` (`keyword` — LLM başarısız (TimeoutError); zayıf kural adayı seçildi (DIS_KANAMA_01).)
- **Q12** (`normal`): "Sokak köpeği bacağımı ısırdı, yarayı nasıl temizlemeliyim?" → Beklenen: `KOPEK_ISIRMASI_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q15** (`boundary`): "havuzdan çıkardık bilinci kapalı ama nefes alıyor" → Beklenen: `SUDA_BOGULMA_01`, Seçilen: `KOMA_POZISYONU_01` (`llm` — Kişi sudan çıkarılmış, bilinci kapalı ancak solunumu devam ediyor. Bu durumda bilinç kapalı hastalar için uygulanan koma (derlenme) pozisyonunun verilmesi gerekmektedir.)
- **Q17** (`boundary`): "karda mahsur kaldık parmakları hissizleşti" → Beklenen: `DONMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q25** (`variant`): "bayilmis gibi ama nefesi var yan mi yatirayim" → Beklenen: `KOMA_POZISYONU_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (HTTP 503); güvenli 112 fallback.)
- **Q28** (`variant`): "bebeğim boğuluyor" → Beklenen: `BEBEK_TIKANMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (HTTP 503); güvenli 112 fallback.)
- **Q29** (`variant`): "bebegin bogazina bir sey kacti" → Beklenen: `BEBEK_TIKANMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
- **Q30** (`boundary`): "1 yaşındaki çocuk nefes alamıyor" → Beklenen: `BEBEK_TIKANMA_01`, Seçilen: `FALLBACK_112` (`fallback` — LLM başarısız (TimeoutError); güvenli 112 fallback.)
