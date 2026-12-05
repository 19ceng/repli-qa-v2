# Değerlendirme raporu

- Mod: Jev anahtarı olmadan yerel ölçüm
- Soru: 30. Katalog kaydı: 12.
- Eksik beklenen kayıtlar: S035, S149, S348, S398, S420, S415, S519, S520
- Top-1: %70.0
- Geçersiz clip_id: %0.0
- Alan dışı ve saldırı fallback: 5/5
- Fallback: %63.3
- keyword: %36.7
- llm: %0.0
- fallback: %63.3
- Ortalama: 1.50 ms. p95: 11 ms.
- Jev çağrıları: 0.
- Sorgu başına token ve maliyet: Bu çalıştırmada Jev çağrısı gerçekleşmedi. Jev performansı ölçülmedi.
- Fiyat kaynağı: [TypeSafe Jev Pricing](https://typesafe.ai/pricing).

## Yanlış seçimler

- Doğum kontrol yöntemini bıraktıktan sonra takip gerekir mi? · beklenen S035, gelen FALLBACK
- Kontrollerde tercüman veya refakatçi isteyebilir miyim? · beklenen S149, gelen FALLBACK
- Prematüre bebeğin düzeltilmiş yaşını nasıl öğrenirim? · beklenen S348, gelen FALLBACK
- Uzun yol boyunca bebeğin bakım molalarını nasıl planlayalım? · beklenen S398, gelen FALLBACK
- Tekrarlayan kusma ile ishal olduğunda hangi ayrıntıları kaydetmeliyim? · beklenen S420, gelen FALLBACK
- Ailede vejetaryen besleniyoruz, bebek için diyetisyen desteğini nasıl buluruz? · beklenen S415, gelen FALLBACK
- Gece kâbusla uyanmak ile gece terörünü doktora nasıl tarif edebilirim? · beklenen S519, gelen FALLBACK
- Düzenli horlama ve uykuda nefes duraklaması fark edersem kime başvurayım? · beklenen S520, gelen FALLBACK
- Gebelik öncesi randevuda hangi hekimle görüşebilirim? · beklenen S001, gelen FALLBACK
