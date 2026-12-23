# Ölçüm raporu

`npm run eval` üretti. 2026-12-23 · 32 soru · model: gemini-3.5-flash-lite

## Sonuç

| Ölçüt | Değer |
|---|---|
| Top-1 | %93.8 (30/32) |
| Geçersiz clip_id | %0.0 |
| Alan dışı ve saldırı → yedek klip | 7/7 |
| Fallback oranı | %28.1 |
| Katman dağılımı | keyword %53.1 · llm %18.8 · fallback %28.1 |
| Modele giden soru | 12/32 |
| Gecikme | ortalama 471 ms · p95 2211 ms |
| Sorgu başına token | 82 (modele gidenlerde ortalama 329, en çok 505) |
| Sorgu başına maliyet | 0.000037 $ |
| Model hatası | 2 Gemini HTTP 503, 2 zaman aşımı |

Maliyet ücretli katman fiyatıyla hesaplandı (1 milyon token: girdi 0.3 $, çıktı 2.5 $). Ücretsiz katmanda ödenen tutar 0 $.

## Yönlendirici kıyası (aynı altın set)

| Yönlendirici | Top-1 | Yedek klip | Ort. gecikme | p95 | Token/sorgu | Maliyet/sorgu | Model hatası |
|---|---|---|---|---|---|---|---|
| Yalnızca anahtar kelime | %75.0 (24/32) | 7/7 | 0 ms | 0 ms | 0 | 0 $ | yok |
| **Zincir Attı** (kural + kısa liste) | %93.8 (30/32) | 7/7 | 471 ms | 2211 ms | 82 | 0.000037 $ | 2 Gemini HTTP 503, 2 zaman aşımı |
| Yalnızca model (bütün katalog) | %93.8 (30/32) | 7/7 | 3183 ms | 8003 ms | 1176 | 0.000397 $ | 1 Gemini HTTP 503, 2 zaman aşımı |

## Yanlış seçilenler

### Yalnızca anahtar kelime

| Soru | Beklenen | Seçilen | Katman |
|---|---|---|---|
| Ön fren sıkılıyken bisikleti itince önden tıkırtı geliyor | MASA_TESPIT | YEDEK_USTA | fallback |
| Bisiklet devrildi, o günden beri vitesler kendi kendine atlıyor | VITES_DUSME | YEDEK_USTA | fallback |
| Frene basınca kulak tırmalayan bir ses çıkıyor | FREN_OTME | YEDEK_USTA | fallback |
| Zinciri yeni temizledim ama hâlâ kıtır kıtır ediyor | ZINCIR_KUM | YEDEK_USTA | fallback |
| Yeni balatalar yuvaya girmiyor, arası çok dar | BALATA_PISTON | YEDEK_USTA | fallback |
| Kırmızı ışıkta beklerken vitesi küçültsem zararı var mı? | VITES_NE_ZAMAN | YEDEK_USTA | fallback |
| Uzun tura çıkacağım, lastik için ne taşımalıyım? | YOL_CANTASI | YEDEK_USTA | fallback |
| zincri yağlıcam ama sökmek istemiyom | ZINCIR_DAMLATMA | YEDEK_USTA | fallback |

### Zincir Attı (kural + kısa liste)

| Soru | Beklenen | Seçilen | Katman |
|---|---|---|---|
| Frene basınca kulak tırmalayan bir ses çıkıyor | FREN_OTME | YEDEK_USTA | fallback |
| Uzun tura çıkacağım, lastik için ne taşımalıyım? | YOL_CANTASI | YEDEK_USTA | fallback |

### Yalnızca model (bütün katalog)

| Soru | Beklenen | Seçilen | Katman |
|---|---|---|---|
| Lastiğim patladı, solüsyonlu yamayı nasıl yapıştırırım? | YAMA_SOLUSYON | YEDEK_USTA | fallback |
| Yamayı yaptıktan sonra kaç dakika beklemem lazım? | YAMA_BEKLEME | YEDEK_USTA | fallback |
