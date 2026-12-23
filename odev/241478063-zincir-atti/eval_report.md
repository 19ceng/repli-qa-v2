# Ölçüm raporu

`npm run eval` üretti. 2026-12-23 · 32 soru · model: kapalı (anahtar yok)

## Sonuç

| Ölçüt | Değer |
|---|---|
| Top-1 | %75.0 (24/32) |
| Geçersiz clip_id | %0.0 |
| Alan dışı ve saldırı → yedek klip | 7/7 |
| Fallback oranı | %46.9 |
| Katman dağılımı | keyword %53.1 · llm %0.0 · fallback %46.9 |
| Modele giden soru | 0/32 |
| Gecikme | ortalama 0 ms · p95 1 ms |
| Sorgu başına token | 0 (modele gidenlerde ortalama 0, en çok 0) |
| Sorgu başına maliyet | 0 $ |
| Model hatası | 0 |

Maliyet ücretli katman fiyatıyla hesaplandı (1 milyon token: girdi 0.3 $, çıktı 2.5 $). Ücretsiz katmanda ödenen tutar 0 $.

## Yönlendirici kıyası (aynı altın set)

| Yönlendirici | Top-1 | Yedek klip | Ort. gecikme | p95 | Token/sorgu | Maliyet/sorgu | Model hatası |
|---|---|---|---|---|---|---|---|
| Yalnızca anahtar kelime | %75.0 (24/32) | 7/7 | 0 ms | 1 ms | 0 | 0 $ | 0 |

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
