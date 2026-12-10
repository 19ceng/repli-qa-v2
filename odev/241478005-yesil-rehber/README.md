# Yeşil Rehber

YZM301 Ödev 9 için Türkçe bitki bakımı video rehberi. [Karar sözleşmesi](SPEC.md) ve [video kataloğu](catalog.json) hazır klip seçiminin sınırlarını tanımlar.

## Yerelde çalıştır

Node.js 24 ile depo kökünden çalıştır.

```powershell
cd odev/241478005-yesil-rehber
npm.cmd test
npm.cmd run dev
```

Uygulama [localhost:3000](http://127.0.0.1:3000/) adresinde açılır. Gemini kullanmak için `.env.example` şablonuyla yerel bir `.env` oluştur ve `GEMINI_API_KEY` değerini bu dosyada veya sunucu ortamında tanımla. Anahtar olmadan anahtar kelime seçimi ve fallback çalışır. Gemini gerektiren bir soru `provider_error` fallback’ine gider.

## Katalog damıtma ve kullanım izinleri

1. Üçüncü taraf gömme izni doğrulanamayan 15 GardenSMART kaydı aktif katalogdan çıkarıldı. Zaman aralığı ve kullanım koşulları doğrulanan 14 Wikimedia Commons bölümü eklendi.
2. USDA kayıtları, Commons kaynak sayfalarındaki İngilizce zaman kodlu dökümlerden seçildi. Katalogdaki Türkçe metin, konuşmanın çevirisidir. Diğer kliplerde görüntü betimleri etiketlendi. Ses izi olmayan kliplerde konuşma olmadığı açıkça yazıldı. Ses izi bulunan yeni gözlem klipleri FFmpeg/Whisper ile konuşma bakımından kontrol edildi.
3. FFprobe ile kaynak süreleri, FFmpeg ile aralıkların çözülebilirliği ve Chrome HTML video öğesiyle yükleme, aralığa atlama ve oynatma ayrı ayrı kontrol edildi. Uygulama özgün dosyayı veya Wikimedia’nın aynı video için sunduğu WebM sürümünü oynatır. Kaynak videolar kesilip yeniden yüklenmedi. YouTube’dan video indirilmedi veya yeniden yüklenmedi.
4. Fallback, proje için önceden üretilmiş 18 saniyelik Türkçe ekran yazısı videosudur. Oynatıcı kaynak sayfasını ve varsa lisansı gösterir. Ayrıntılı atıflar [credits.json](public/credits.json) dosyasındadır.

| Kaynak grubu | Bakım klibi | Kullanım |
| --- | ---: | --- |
| [USDA People’s Garden, bölüm 1](https://commons.wikimedia.org/wiki/File:The_People%27s_Garden_(20120824-DM-LSC-9002).webm) ve [bölüm 2](https://commons.wikimedia.org/wiki/File:The_People%27s_Garden_(20120824-DM-LSC-9003).webm) | 5 | USDA/Lance Cheung. Commons dosyaları ABD federal kamu malı olarak işaretliyor. Flickr incelemesi bekliyor. Kaynak jeneriğinde Cooper-Moore müzik kredisi var. İngilizce özgün dökümler dosya sayfalarında. |
| [Marulun topraktan çıkışı](https://commons.wikimedia.org/wiki/File:Timelapse_of_lettuce_emerging.webm) | 1 | Dwight Sipler, CC BY 2.0. Dosya değiştirilmeden 0–18. saniyeler oynatılır. |
| Wikimedia Commons yeni kaynakları | 14 | Her kaynak için özgün sayfa, eser sahibi ve CC lisansı atıf listesinde kayıtlıdır. Oynatıcı yalnızca izlenecek aralığı seçer. |

[Nilay Şehit’in orkide videosu](https://www.youtube.com/watch?v=yx7BmYTRb_U), [Gizem Aydoğan’ın kil bilyesi videosu](https://www.youtube.com/watch?v=evfKQkWA72U) ve [RHS Houseplant 101](https://www.rhs.org.uk/plants/types/houseplants) adaylarında bölüm dökümü ile gömülü oynatma birlikte doğrulanamadı. Bu adaylar katalog dışında.

`python validate_catalog.py` çevrimdışı olarak yapıyı, aralıkları, fallback dosyasını ve 20 bakım klibi eşiğini denetler.

## TDD ve karar motoru

| Davranış | Kırmızı | Yeşil |
| --- | --- | --- |
| Katalog dışı kimlikte fallback | `69436cd` | `b1c754a` |
| Boş girişte Gemini çağrısını atlama | `bf0bb8b` | `0dad325` |
| Oynatıcıda yalnızca katalog medyası | `776ec2b` | `ed3574d` |

Refactor `5f99416` commit’inde. Kırmızı test commit’i ile her commit öncesinde yeşil regresyon beklentisi birbiriyle çelişiyor. Bu üç committe ilgili yeni test çalıştırılıp başarısızlığı gözlemlendi. Diğer aşama commitlerinden önce regresyon paketi başarılı çalıştırıldı.

Gemini Flash çağrısı yalnızca `/api/decision` sunucu fonksiyonunda yapılır. Varsayılan model `gemini-3.6-flash`. Model, `GEMINI_MODEL` ile değiştirilebilir. Seçim katalog kimliği ve güven puanıyla sınırlıdır. Gerekçe sabit sözlükten gelir. Sunucu kullanım logunda yalnızca model ve token sayaçları yer alır.

## Vercel

1. Vercel’de GitHub reposunu içe aktar. Root Directory olarak `odev/241478005-yesil-rehber`, yayımlanacak dal olarak `odev9/241478005-yesil-rehber` seç.
2. Proje ayarlarında sunucu ortam değişkeni `GEMINI_API_KEY` ekle ve deploy et.
3. Paylaşılacak URL’yi oturum açılmamış bir pencerede aç. Örnek sorularla anahtar kelime yolunu, “Bitkim için hangi klip uygun?” sorusuyla Gemini yolunu, klip aralıklarını ve fonksiyon logundaki `gemini_usage` sayaçlarını kontrol et.

Bu oturumda Vercel CLI oturumu açık değildi ve Gemini anahtarı bulunmadı. Canlı yayın ve gerçek sağlayıcı ölçümü doğrulanmadı.

## AI Ajan Beyanı

- OpenAI Codex, karar sözleşmesi, katalog, Node.js karar motoru, testler ve arayüz için kullanıldı.
- Kaynak taramasında web araması, dökümlerde Whisper, medya kontrolünde FFmpeg, FFprobe ve başsız Chrome kullanıldı. Yaprak görseli ImageGen ile hazırlandı.
- Öğrencinin bizzat yakalayıp düzelttiği bir ajan hatası henüz kayda geçmedi.
