# Yeşil Rehber

YZM301 Ödev 9 için Türkçe bitki bakımı video rehberi. [Karar sözleşmesi](SPEC.md) ve [video kataloğu](catalog.json) hazır klip seçiminin sınırlarını tanımlar.

**Decision, not Generate.** İstek geldiğinde uygulama izinli katalogdan bir video bölümü seçer. Metin, video, ses veya avatar üretmez. Canlı uygulama [yesil-rehber.vercel.app](https://yesil-rehber.vercel.app/) adresinde, çalışma [Draft PR #39](https://github.com/19ceng/repli-qa-v2/pull/39) üzerinde.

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

Refactor `5f99416` commit’inde. Kırmızı test commit’i ile her commit öncesinde yeşil regresyon beklentisi birbiriyle çelişiyor. Üç çift izole arşivlerde yeniden çalıştırıldı. Kırmızılar birer beklenen hatayla `1`, yeşiller sırasıyla 1/1, 2/2 ve 3/3 geçerek `0` döndürdü. Diğer aşama commitlerinden önce regresyon paketi başarılı çalıştırıldı.

Ön katman boş, uzun, saldırı veya belirgin alan dışı girdileri ele alır ve güçlü bir eşleşmede doğrudan seçer. Belirsiz soruda `/api/decision` sunucu fonksiyonu Gemini’ye yalnızca soru ile aday kimliği, başlığı ve etiketlerini gönderir. Varsayılan model `gemini-3.5-flash-lite`. Sunucu kabul edilen kimliği ve güven skorunu denetler. İki saniyelik zaman aşımı, yetersiz güven, sağlayıcı hatası veya geçersiz karar hazır fallback klibini seçtirir. Gerekçe sabit sözlükten gelir. Kullanım logunda model ve token sayaçları yer alır.

## Ölçümler

Proje klasöründe `npm test`, `python validate_catalog.py` ve `npm run build` çevrimdışı regresyon, katalog ve yapı kontrollerini çalıştırır. `npm run eval` kayıtlı Gemini anahtarıyla aynı 25 soruyu A ve B için ölçer ve [eval_report.md](eval_report.md) dosyasını yazar. Altın set `ec6be5a` commit’inde gerçek değerlendirmeden önce sabitlendi. Regresyonda 13/13 test geçti.

Hocanın `--dir` denetimini Git’ten alınan temiz bir kopyada çalıştır. Çalışma dizininde yerel `.env` varsa bu mod, Git tarafından yok sayılan dosyayı da tarar. `--base v2/main --head HEAD` modu PR’ın gönderilen dosyalarını denetler.

İkinci gerçek koşuda A %84 ve 1 ms p95, B %88 ve 2008 ms p95 aldı. B’nin geçersiz kimlik oranı %0, saldırı fallback sonucu 4/4. Model eğrelti klibiyle bir ek doğru seçim yaptı. Altı sağlayıcı çağrısının beşinde sayaç alınamadı. Ortalama standart maliyetin ölçülebilen alt sınırı sorgu başına $0.00001571. Maliyet eşiği tüm çağrılar için doğrulanamadı. İlk koşuda her iki yönlendirici %84 aldı.

## Vercel

Vercel proje kökü `odev/241478005-yesil-rehber`, yayın dalı `odev9/241478005-yesil-rehber`. `GEMINI_API_KEY` yalnızca Production ortamında hassas sunucu değişkeni olarak tutulur.

Canlı adres oturumsuz Chrome’da 390 ve 1366 px genişliklerde açıldı. Bekleme animasyonu, kaynak bağlantısı, karar katmanı, gecikme, saldırı fallback’i ve Frenk soğanı klibinin 38–71 sn sınırı doğrulandı. Canlı Gemini, eğrelti sorusuna 835 ms’de katalog klibi seçti.

## Demo ve teslim

- [Canlı Vercel uygulaması](https://yesil-rehber.vercel.app/)
- [GitHub Draft PR #39](https://github.com/19ceng/repli-qa-v2/pull/39)
- Demo video bağlantısı · Yükleme bekliyor. [78 saniyelik çekim planı, başlık ve açıklama](DEMO.md).

## AI Ajan Beyanı

- OpenAI Codex üç aşamada SPEC, katalog, Node.js yönlendiricisi, arayüz, regresyon, gerçek eval ve dağıtım için kullanıldı. Görsel ImageGen ile, medya doğrulaması FFmpeg ve Chrome ile yapıldı.
- İlk `git fetch v2` denemesinde izin sorunu vardı. Öğrenci daha sonra izin verdi ve Codex fetch, dal ve PR işlemlerini tamamladı.
- Codex’in ilk kataloğundaki GardenSMART bölümleri oynatılabildi ancak gömme izni doğrulanamadı. Öğrenci ikinci aşamada bu sorunun giderilmesini istedi. Codex bu kayıtları aktif katalogdan çıkarıp açık lisanslı Commons bölümleriyle değiştirdi.
- Öğrenci Gemini anahtarını yerel dosyaya ekledi, Vercel’de oturum açtı ve GitHub deposuna erişim verdi. Test komutlarını, ölçümleri ve dağıtım doğrulamasını Codex yürüttü.
