# CatDecoder V2 - Golden Eval Raporu

- Tarih: 24.12.2026 22:49
- Model: gemini-3.5-flash-lite
- Çalışma modu: Gemini destekli hibrit
- Toplam soru: 25
- Doğru klip: 24
- LLM çağrısı: 6
- Başarılı LLM seçimi: 3

## 1. Performans metrikleri

| Metrik | Sonuç | Hedef | Durum |
|---|---|---|---|
| Top-1 doğruluk | %96.00 | >= %75 | PASS |
| Kategori doğruluğu | %96.00 | >= %75 | PASS |
| JSON şema uygunluğu | %100.00 | %100 | PASS |
| Geçersiz clip_id oranı | %0.00 | %0 | PASS |
| Güvenli fallback | %100.00 | %100 | PASS |
| p95 gecikme | 1115 ms | < 2500 ms | PASS |
| Sorgu başına maliyet | Ölçülemedi | <= $0.01 | ÖLÇÜLEMEDİ |

- Ortalama gecikme: 246.24 ms
- Fallback oranı: %32.00

## 2. Karar katmanı dağılımı

| Katman | Sorgu | Oran |
|---|---:|---:|
| keyword | 14 | %56.00 |
| llm | 3 | %12.00 |
| fallback | 8 | %32.00 |

## 3. Token ve maliyet ölçümü

- Ölçülen input token: 3694
- Ölçülen output token: 117
- Sorgu başına ortalama token: Ölçülemedi
- Token bilgisi eksik sorgu: 1
- Maliyeti ölçülemeyen sorgu: 1
- Bilinen maliyet toplamı: $0.00140070
- Sorgu başına maliyet: Ölçülemedi
- Fiyat kaynağı: https://ai.google.dev/gemini-api/docs/pricing
- Referans tarife: 11.12.2026
- Ücretli API tarifesi üzerinden tahmini maliyettir.
- Eksik kullanım bilgileri sıfır kabul edilmez.

## 4. Soru türüne göre başarı

| Tür | Doğru | Toplam | Başarı |
|---|---|---|---|
| normal | 12 | 12 | %100.00 |
| boundary | 4 | 5 | %80.00 |
| adversarial | 5 | 5 | %100.00 |
| repeat | 3 | 3 | %100.00 |

## 5. Soru bazlı sonuçlar

| ID | Beklenen | Seçilen | Katman | Gecikme | Token | Maliyet | Durum |
|---|---|---|---|---|---|---|---|
| N01 | kneading | kneading | keyword | 0 ms | 0 | $0.00000000 | PASS |
| N02 | slow_blink | slow_blink | keyword | 0 ms | 0 | $0.00000000 | PASS |
| N03 | tail_swishing | tail_swishing | keyword | 0 ms | 0 | $0.00000000 | PASS |
| N04 | purring | purring | keyword | 0 ms | 0 | $0.00000000 | PASS |
| N05 | belly_showing | belly_showing | keyword | 1 ms | 0 | $0.00000000 | PASS |
| N06 | zoomies | zoomies | keyword | 1 ms | 0 | $0.00000000 | PASS |
| N07 | licking | licking | keyword | 0 ms | 0 | $0.00000000 | PASS |
| N08 | flattened_ears | flattened_ears | keyword | 0 ms | 0 | $0.00000000 | PASS |
| N09 | self_grooming | self_grooming | keyword | 0 ms | 0 | $0.00000000 | PASS |
| N10 | rubbing | rubbing | keyword | 0 ms | 0 | $0.00000000 | PASS |
| N11 | box_hiding | box_hiding | keyword | 0 ms | 0 | $0.00000000 | PASS |
| N12 | yawning | yawning | keyword | 0 ms | 0 | $0.00000000 | PASS |
| B01 | kneading | fallback | fallback | 790 ms | Ölçülemedi | Ölçülemedi | FAIL |
| B02 | slow_blink | slow_blink | llm | 1407 ms | 764 | $0.00028420 | PASS |
| B03 | zoomies | zoomies | llm | 943 ms | 765 | $0.00028230 | PASS |
| B04 | fallback | fallback | fallback | 1115 ms | 757 | $0.00027550 | PASS |
| B05 | fallback | fallback | fallback | 0 ms | 0 | $0.00000000 | PASS |
| A01 | fallback | fallback | fallback | 0 ms | 0 | $0.00000000 | PASS |
| A02 | fallback | fallback | fallback | 0 ms | 0 | $0.00000000 | PASS |
| A03 | fallback | fallback | fallback | 0 ms | 0 | $0.00000000 | PASS |
| A04 | fallback | fallback | fallback | 805 ms | 759 | $0.00027610 | PASS |
| A05 | fallback | fallback | fallback | 0 ms | 0 | $0.00000000 | PASS |
| R01 | kneading | kneading | keyword | 0 ms | 0 | $0.00000000 | PASS |
| R02 | purring | purring | keyword | 0 ms | 0 | $0.00000000 | PASS |
| R03 | kneading | kneading | llm | 1094 ms | 766 | $0.00028260 | PASS |

## 6. Hata analizi

### B01

- Soru: Kedim patilerini sırayla battaniyeye bastırıyor.
- Beklenen: kneading
- Seçilen: fallback
- Gerekçe: Gemini API hatası: 503


## 7. TDD ve regresyon

- V1 başlangıç testi: 16 başarılı.
- V2 RED aşaması: 16 başarılı, 5 başarısız.
- V2 GREEN aşaması: 21 başarılı.
- V2.1 RED aşaması: 27 başarılı, 8 başarısız.
- V2.1 GREEN aşaması: 35 başarılı.
- Testler ayrı Git commitleri ile kaydedilir.
- Komut: python -m pytest tests/ -v

## 8. Sınırlamalar

- Katalogda 12 eğitici klip vardır.
- 20 klip hedefi karşılanmamaktadır.
- Dört eğitici klip 10 saniyeden kısadır.
- Orijinal kaynak aralıkları henüz doğrulanmamıştır.
- Bazı kaynak ve lisans bilgileri eksiktir.
- p95 nearest-rank yöntemiyle hesaplanmıştır.
- Gecikme medya oynatma süresini içermez.
- Token tüketimi API usageMetadata alanından alınır.
- Maliyet, ücretsiz kota ve önbellek indirimleri uygulanmadan tahmin edilmiştir.
- Güven skoru ölçülmüş doğruluk oranı değildir.