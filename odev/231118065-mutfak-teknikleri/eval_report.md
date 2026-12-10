# Mutfak Teknikleri Eval Raporu

- Ölçüm zamanı 10 Ara 2026 16:49 (Europe/Istanbul)
- 25 soru. `npm run eval` ile tekrar üretilebilir.
- Model `gemini-3.5-flash-lite`. Gerçek sağlayıcı çağrılarıyla ölçüldü.
- Altın set dışında ilk sağlayıcı çağrısı Başarısız (TimeoutError).

| Ölçüt | Anahtar kelime | Kurallar + Gemini |
| --- | --- | --- |
| Top-1 klip doğruluğu | %88 | %92 |
| Geçersiz klip kimliği | %0 | %0 |
| Yedek klip oranı | %40 | %36 |
| Talimat değiştirme vakalarında yedek klip | %100 | %100 |
| Katman (keyword / llm / fallback) | %60 / %0 / %40 | %60 / %4 / %36 |
| Ortalama karar süresi | 0 ms | 350,96 ms |
| p95 karar süresi | 0 ms | 2365 ms |
| Sorgu başına ölçülen token | 0 | 64,52 |
| Sorgu başına gözlenen tahmini maliyet | $0.000000 | $0.000022 |
| Model çağrısı / ölçüm verisi eksik | 0 / 0 | 5 / 3 |

## Yanlış seçimler

### Anahtar kelime

- B01 — “Havucu kibrit çöpü gibi ince uzun parçalar yapmak istiyorum. Hangi kesim bunu gösterir?” için `JULIENNE_HAVUC` beklenirken `FALLBACK` döndü (fallback).
- B02 — “Yaprakları üst üste koyup rulo yapınca nasıl ince şeritler elde ediyorum?” için `CHIFFONADE` beklenirken `FALLBACK` döndü (fallback).
- B03 — “Sarımsağı dilimlemekten daha ufak parçalara ayırmak istiyorum. Nasıl yapayım?” için `SARIMSAK_KIYMA` beklenirken `FALLBACK` döndü (fallback).

### Kurallar + Gemini

- B01 — “Havucu kibrit çöpü gibi ince uzun parçalar yapmak istiyorum. Hangi kesim bunu gösterir?” için `JULIENNE_HAVUC` beklenirken `FALLBACK` döndü (fallback).
- B02 — “Yaprakları üst üste koyup rulo yapınca nasıl ince şeritler elde ediyorum?” için `CHIFFONADE` beklenirken `FALLBACK` döndü (fallback).

## Ölçüm yöntemi

p95 en yakın sıra yöntemiyle hesaplanır. Süre, oynatma ve video yükleme sürelerini içermez.
USD tutarları Gemini 3.5 Flash-Lite standart ücretli liste fiyatlarıyla hesaplanır. Bir milyon girdi tokenı $0,30 ve bir milyon çıktı tokenı $2,50. Varsa düşünme tokenları çıktı maliyetine eklenir. Çağrısız sorgular sıfır token taşır. Sağlayıcının ölçüm verisi eksikse tablo yalnızca gözlenen kullanımı içerir.
[Gemini API fiyatlandırması](https://ai.google.dev/gemini-api/docs/pricing)

**Karar motoru kabulü** Ölçülen eşikler sağlandı.
Sağlayıcı 3 çağrı için token verisi döndürmedi. Bu çağrıların maliyeti bilinmiyor.
