# Yeşil Rehber

YZM301 Ödev 9 için Türkçe bitki bakımı video kataloğu. Kullanıcı soru sorduğunda uygulama [catalog.json](catalog.json) dosyasından bir klip seçecek. Karar sözleşmesi ve kabul eşikleri [SPEC.md](SPEC.md) dosyasında yer alır.

## Katalog damıtma ve doğrulama

1. Türkçe adaylar ve yayıncıların eğitim kaynakları tarandı. Bir kayıt için tek bir bakım niyetini karşılayan, kendi başına anlaşılır 10–60 saniyelik bir bölüm arandı.
2. USDA klipleri, Wikimedia Commons'taki zaman damgalı dökümlerden bölündü ve konuşmalar Türkçeye çevrildi. GardenSMART bölümlerinin sınırları FFmpeg'in Whisper filtresiyle çıkarılan yerel dökümlerden seçildi. Gömme ve çeviri yayımlama izni doğrulanmadığı için GardenSMART adaylarının `transcript` alanında kısa Türkçe bölüm özetleri bulunur. Sessiz marul klibi FFmpeg ile alınan karelerden betimlendi. İki USDA klibi özellikle büyük yetiştirme kabına yöneliktir.
3. FFprobe ile kaynak süreleri, FFmpeg ile her bölümün görüntü ve varsa ses akışı kontrol edildi. Başsız Chrome 22 kaydın tamamını HTML `<video>` içinde yükledi, her aralığın bitişinden yarım saniye öncesine gitti ve oynatmayı başlattı.
4. Fallback için FFmpeg ile 18 saniyelik Türkçe ekran yazısı videosu hazırlandı. Dosya [media/fallback.mp4](media/fallback.mp4) konumunda ve normal bir MP4 oynatıcıda açılabilir.

| Özgün kaynak | Oynatılan bölüm | Kullanım izni |
| --- | ---: | --- |
| [USDA People's Garden, mobil yetiştirme kabı, bölüm 1](https://commons.wikimedia.org/wiki/File:The_People%27s_Garden_(20120824-DM-LSC-9002).webm) | 2 | USDA/Lance Cheung. Commons dosyayı ABD federal kamu malı olarak işaretliyor. |
| [USDA People's Garden, mobil yetiştirme kabı, bölüm 2](https://commons.wikimedia.org/wiki/File:The_People%27s_Garden_(20120824-DM-LSC-9003).webm) | 3 | USDA/Lance Cheung. Commons dosyayı ABD federal kamu malı olarak işaretliyor. |
| [Timelapse of lettuce emerging](https://commons.wikimedia.org/wiki/File:Timelapse_of_lettuce_emerging.webm) | 1 | Dwight Sipler, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Kaynaktan 0–18. saniyeler seçildi, video dosyası değiştirilmedi. |
| [GardenSMART 2024 Video Tips](https://www.gardensmart.tv/?p=video_tips&year=2024) | 10 | Yayıncı haklarını saklı tutuyor. Üçüncü taraf gömme ve çevrilmiş konuşma metnini yayımlama izni doğrulanamadı. |
| [GardenSMART Video Tips](https://www.gardensmart.tv/?p=video_tips) | 5 | Aynı izin durumu geçerli. |
| Yeşil Rehber fallback | 1 | Proje için hazırlanmış özgün video. |

**21 bakım bölümü ve 1 fallback** için zaman aralığı ve oynatma doğrulandı. GardenSMART’a ait 15 kayıt taslak adaydır. Gömme izni alınana veya uygun lisanslı kaynakla değiştirilene kadar bunlar yayımlanacak oynatıcıda kullanılmamalıdır. USDA dosyalarının Commons sayfalarında Flickr incelemesi bekliyor. Kaynak jeneriğinde Cooper-Moore müzik kredisi yer alıyor. Bu aşamada Git'e eklenen tek video özgün fallback dosyasıdır.

[Nilay Şehit'in orkide bakımı videosu](https://www.youtube.com/watch?v=yx7BmYTRb_U), [Gizem Aydoğan'ın kil bilyesi bakım videosu](https://www.youtube.com/watch?v=evfKQkWA72U) ve [RHS Houseplant 101](https://www.rhs.org.uk/plants/types/houseplants) adaylarında bölüm dökümü ile gömülü oynatma birlikte doğrulanamadı. YouTube videoları katalog dışında. Bu çalışma sırasında YouTube'dan video indirilmedi veya yeniden yüklenmedi. Bakım videolarının konuşma dili İngilizcedir ve marul videosu sessizdir.

## Katalog kontrolünü çalıştır

Komutları depo kökünden çalıştır.

```powershell
python odev/241478005-yesil-rehber/validate_catalog.py --draft
python odev/241478005-yesil-rehber/validate_catalog.py
```

İlk komut alanları, süre aralıklarını, kimliklerin ve aralıkların benzersizliğini, kaynak biçimini ve yerel fallback dosyasını kontrol eder. İkinci komut ayrıca 20 bakım klibi eşiğini uygular. Bu komutlar çevrimdışı yapı denetimidir. Kaynak ve içerik doğrulamasının sonuçları yukarıdaki tabloda yer alır.

## AI Ajan Beyanı

- OpenAI Codex, SPEC taslağını, katalog dosyasını ve yapı denetimini hazırlamak için kullanıldı.
- Kaynak taramasında web araması, zaman kodlu dökümde Whisper, medya doğrulamasında FFmpeg, FFprobe ve başsız Chrome kullanıldı.
- Öğrencinin bizzat yakalayıp düzelttiği bir ajan hatası henüz kayda geçmedi.
