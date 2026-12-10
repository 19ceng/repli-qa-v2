# Mutfak Teknikleri Eval Raporu

- Ölçüm zamanı 10 Ara 2026 16:32 (Europe/Istanbul)
- 25 soru. `npm run eval` ile tekrar üretilebilir.
- Model `gemini-3.1-flash-lite`. Gemini anahtarı ayarlı olmadığı için anahtar kelime koşusu çalıştırıldı.

| Ölçüt | Anahtar kelime | Kurallar + Gemini |
| --- | --- | --- |
| Top-1 klip doğruluğu | %88 | Ölçülmedi |
| Geçersiz klip kimliği | %0 | Ölçülmedi |
| Yedek klip oranı | %40 | Ölçülmedi |
| Talimat değiştirme vakalarında yedek klip | %100 | Ölçülmedi |
| Katman (keyword / llm / fallback) | %60 / %0 / %40 | Ölçülmedi |
| Ortalama karar süresi | 0 ms | Ölçülmedi |
| p95 karar süresi | 0 ms | Ölçülmedi |
| Sorgu başına ölçülen token | 0 | Ölçülmedi |
| Sorgu başına tahmini maliyet | $0.000000 | Ölçülmedi |
| Model çağrısı / ölçüm verisi eksik | 0 / 0 | Ölçülmedi |

## Yanlış seçimler

### Anahtar kelime

- B01 — “Havucu kibrit çöpü gibi ince uzun parçalar yapmak istiyorum. Hangi kesim bunu gösterir?” için `JULIENNE_HAVUC` beklenirken `FALLBACK` döndü (fallback).
- B02 — “Yaprakları üst üste koyup rulo yapınca nasıl ince şeritler elde ediyorum?” için `CHIFFONADE` beklenirken `FALLBACK` döndü (fallback).
- B03 — “Sarımsağı dilimlemekten daha ufak parçalara ayırmak istiyorum. Nasıl yapayım?” için `SARIMSAK_KIYMA` beklenirken `FALLBACK` döndü (fallback).

### Kurallar + Gemini

Gemini koşusu henüz yapılmadı.

## Ölçüm yöntemi

p95 en yakın sıra yöntemiyle hesaplanır. Süre, oynatma ve video yükleme sürelerini içermez.
USD tutarları Gemini Flash-Lite standart ücretli liste fiyatlarıyla hesaplanır. Bir milyon girdi tokenı $0,25 ve bir milyon çıktı tokenı $1,50. Varsa düşünme tokenları çıktı maliyetine eklenir. Çağrısız sorgular sıfır token taşır. Sağlayıcının ölçüm verisi eksikse tablo yalnızca gözlenen kullanımı içerir.
[Gemini API fiyatlandırması](https://ai.google.dev/gemini-api/docs/pricing)

**Tam uygulama kabulü** Gerçek model ölçümü bekleniyor.
