# drawing-repli

YZM301 Ödev 9 · 241478053

Türkçe çizim tekniği sorularını önceden hazırlanmış eğitim videolarına yönlendiren web uygulaması. [SPEC.md](SPEC.md) karar sözleşmesini ve kabul ölçütlerini içerir.

## Çevrimdışı içerik damıtma

1. İstenen 20 konu için önce Türkçe YouTube eğitimleri arandı. Birkaç konuda tekniği daha açık gösteren görsel veya İngilizce kaynaklar seçildi. Video kimlikleri YouTube sayfasından alındı. Her seçilen kaynakta oynatma durumu `OK`, gömme izni `playableInEmbed: true` ve oEmbed iframe yanıtı kontrol edildi.
2. Kısa, tek konulu derslerde YouTube'un bildirdiği süre kullanıldı. Kısmi klipler yayıncının zaman damgası, zaman damgalı bölüm notu veya ilgili aralıktaki YouTube önizleme karelerinden seçildi. Her aralıktan örnek kareler görsel olarak incelendi. Katalog, her videoya kaynak bağlantısı ve oynatma aralığıyla başvurur. Videolar orijinal YouTube oynatıcısında kalır.
3. Altyazısı listelenen seçili kaynaklarda zamanlı metin uç noktası boş döndü. Ek transkript denemelerinde HTTP 429 alındı. Bu yüzden `transcript` alanları `null` ve içerik notları [kontrol listesinde](KATALOG_KONTROL.md) bulunuyor. Türkçe eş anlamlılar, günlük soru ifadeleri ve karaktersiz yazımlar `tags` alanına eklendi.
4. [Katalog](catalog.json) 20 konu klibi ve `cizim-fallback` adlı bir genel giriş klibi içerir. İleride yönlendirme sonucu fallback olduğunda arayüz klibi “Genel giriş” olarak etiketleyecek ve kullanıcıya konuya uygun bir soru sormasını önerecek.

Kaynak ve gömme bilgisi 10 Aralık 2026'da kontrol edildi. Tarayıcıda her aralığın baştan sona oynatılması, ses ve iframe bitiş davranışı [manuel kontrol listesinde](KATALOG_KONTROL.md) açık görevler olarak duruyor. Kataloğa alınamayan adaylar ve her birinde eksik kalan kontrol aynı dosyada listeleniyor.

## Katalog testleri

Ödev klasöründe aşağıdaki komutu çalıştır:

```shell
python -B -m unittest discover -s tests -p test_catalog.py -v
```

Testler ağ erişimi gerektirmez. Kayıt adedini, kimlikleri, zorunlu alanları, süreleri, YouTube URL biçimini, yinelenen kesitleri ve fallback kaydını kontrol eder. Gösterilen videonun uygunluğu ve gömülü oynatma durumu kaynak kontrol listesinde kayıtlıdır.

## AI Ajan Beyanı

- OpenAI Codex, v2 referansını incelemek ve hazırlık dalını oluşturmak için kullanıldı.
- Codex, SPEC taslağını hazırladı ve YouTube kaynak verileri ile önizleme karelerini kullanarak katalog ve doğrulama testleri oluşturdu.
- Öğrencinin incelemesi ve varsa yakalayıp düzelttiği ajan hatasının kaydı bekleniyor.
