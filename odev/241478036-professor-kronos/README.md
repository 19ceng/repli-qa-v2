# Profesör Kronos — Ödev 9

Türkçe bir uzay veya astronomi sorusu sor. Kronos bekleme döngüsünün ardından NASA kataloğundan doğrulanmış bir bölüm seçer. Yanıtta Türkçe altyazı aktarımı, orijinal kaynak aralığı, seçim gerekçesi, karar katmanı ve gecikme görünür.

## Kurulum

Ödev dizininde Python 3.11+ ile çalıştır.

```powershell
python -m pip install -r requirements.txt
python app.py
```

[Laboratuvarı yerelde aç](http://127.0.0.1:5000/). Belirsiz sorularda canlı model için `.env.example` dosyasını `.env` olarak kopyala ve `OPENROUTER_API_KEY` değerini sunucuda tanımla. Varsayılan model `google/gemini-2.5-flash-lite`. Anahtar tarayıcıya gönderilmez.

## Katalog hazırlama

[Katalog](catalog.json), [NASA SVS kaynaklarını](https://svs.gsfc.nasa.gov/) ve yayıncının zaman kodlu altyazılarını gösterir. `start_s` ve `end_s` ana yayındaki saniyelerdir. Bölüm sınırları cümlelerin zaman kodlarına göre seçildi ve `transcript` konuşmanın Türkçe anlam aktarımı olarak yazıldı. Kaynak akışında sekme ve arama gecikmeleri görüldüğü için NASA’nın izin verdiği görseller, kaynakta seçilen aralığa önceden kesilip sessiz MP4 olarak oynatılır. Lisanslı müzik kanalı taşınmaz. Özgün ses için kaynak sayfası açılabilir. [NASA SVS medya koşulları](https://svs.gsfc.nasa.gov/help/)

Tarayıcı, kesitin başından başlayıp kesitin sonunda durur. Bu iki nokta, ana yayındaki katalog aralığına karşılık gelir. Fallback ve önceki bekleme sesi yerel WAV’dır. YouTube medyası kullanılmadı.

Yeni klip eklerken resmi kaynağın WebVTT zaman kodlarında anlamlı bir cümle başlangıcı ve bitişi seç. İzinli kaynak dosyasından kesiti `ffmpeg -ss START -i SOURCE -t DURATION -an -vf scale=-2:360 -c:v libx264 -pix_fmt yuv420p -movflags +faststart CLIP.mp4` ile hazırla. Tarihsel veya varsayımsal ifadeleri aktarımda bağlamıyla koru. Kaynak ofsetlerini, çıktı süresini ve tarayıcı oynatmasını kontrol ettikten sonra katalog ile eval vakasını ekle.

Son katalogda 23 cevap kesiti ve bir yerel fallback var. Yerel Chrome oturumunda her kesitin başlangıcı, oynatma ilerlemesi, süresi ve bitişi kontrol edildi. Ayrıca soru yazarken bekleme, portal geçişi, normal klibin sonunda durma, kaynak gösterimi ve belirsiz/saldırı sorularında fallback doğrulandı.

## Regresyon ve eval

```powershell
python -X utf8 -m unittest discover -s tests -v
python -X utf8 eval.py
```

Repo kökünden `python -X utf8 .github/scripts/evaluate_pr.py --dir odev/241478036-professor-kronos` çalıştır. [Eval raporu](eval_report.md) anahtarsız tabanı, simüle modeli ve varsa canlı ölçümleri gösterir. Simüle ölçümde model token ve maliyeti yoktur.

Önce `tests/test_odev9_contract.py` v1 uygulamasına karşı çalıştırıldı. Üç test kırmızıydı. Bilinmeyen kimlik ve boş girdi mevcut sürümde zaten güvenli fallback üretip boşken modeli çağırmıyordu. Yeni testlerde bu davranışların `layer` ve `latency_ms` ile birlikte dönmesi bekleniyordu. Üçüncü test eski `category` alanı ve eksik yeni alanlar nedeniyle başarısızdı. Aynı testler uygulama değişikliklerinden sonra yeşil oldu. Ayrı kırmızı test commit’i istemi, her commit öncesi takımın yeşil olmasıyla çakıştığı için kırmızı çalıştırma belgelendi ve uygulama ile testler yeşil halde commit edildi.

`tests/test_router.py` mevcut kapsamanın yeni şemaya ve katalog kimliklerine taşınmasının yanı sıra API hatasını ve katalog aralıklarını sınar. `tests/golden_eval.json` yeni astronomi veri setidir.

## Yayın ve demo

- [Girişsiz canlı laboratuvar](https://professor-kronos-odev9.vercel.app/)
- [Ödev 9 demosu · 80 saniye](https://professor-kronos-odev9.vercel.app/static/media/odev9-demo.mp4)

Üretim yayını `odev9/241478036-professor-kronos` dalındaki `odev/241478036-professor-kronos` proje kökünden Vercel CLI ile yapıldı. Yapılandırma statik dosyaları Vercel’in `public/static` dizinine hazırlar.

Demo gerçek Vercel oturumunda bekleme döngüsünü, normal soruyu, belirsiz girdide anahtarsız fallback’i, saldırı girdisinde güvenli fallback’i ve eval raporunu gösterir. Oynatılan yerel bekleme ve fallback WAV dosyaları kaydın ses kanalına eklendi.

## AI Ajan Beyanı

- OpenAI Codex’in yardımıyla kaynak altyazıları ve aralıkları incelendi, yönlendirici ve regresyonlar güncellendi.
- Öğrenci, ilk klip önerilerinin fazla akademik kaldığını belirtti. Ödev 9’da kapsamı uzay ve astronomi olarak belirledi.
- Ajanın ilk uzaktan medya yaklaşımında Chrome zaman aşımına uğradı. Resmî altyazıdan doğrulanan aralıklar, kaynak atfı korunarak sessiz kesitlerle hazırlandı.
- Canlı model ve Vercel doğrulaması hesap veya anahtar bulunmadığında yerel ve simüle sonuçlardan ayrı belirtildi.
