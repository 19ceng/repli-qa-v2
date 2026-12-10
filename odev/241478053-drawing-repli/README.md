# Drawing Repli

YZM301 Ödev 9 · 241478053

Türkçe çizim sorularını önceden hazırlanmış YouTube klipleriyle eşleştiren çizim masası.

## Yerel kurulum

Ödev klasöründeki PowerShell terminalinde çalıştır.

```powershell
python -m pip install -r requirements-dev.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

Tarayıcıda [Drawing Repli](http://127.0.0.1:8000) adresini aç. Varsayılan yönlendirme çevrimdışıdır. Video oynatma için YouTube erişimi gerekir.

## Vercel yayını

[Canlı Drawing Repli](https://241478053-drawing-repli.vercel.app) Vercel üretim adresidir. Girişsiz bir tarayıcı oturumunda sayfa, JavaScript, CSS, görsel ve katalog uç noktaları doğrulandı. Vercel projesinin kök dizini `odev/241478053-drawing-repli`. Dağıtım Python 3.13 ve FastAPI giriş noktası `app.py` ile hazırlandı. [FastAPI için Vercel kılavuzu](https://vercel.com/docs/frameworks/backend/fastapi)

Katalog uygulamada `/api/catalog` üzerinden okunur. Yayın varsayılan olarak Gemini kapalı çalışır. Ücretsiz Gemini erişimi varsa `GEMINI_API_KEY`, `GEMINI_MODEL` ve etkinleştirme değişkeni `DRAWING_REPLI_ENABLE_GEMINI` Vercel projesinin sunucu ortamında ayarlanabilir. `.env` dosyası dağıtım arşivinden hariç tutulur.

## Yönlendirme ve oynatma

FastAPI `POST /api/route` girdiyi güvenlik kuralları ve Türkçe anahtar kelimelerle değerlendirir. Açık eşleşmeler `keyword` katmanında çözülür. Belirsiz sorgular, etkinleştirilmişse Gemini Flash'a gönderilir. Modelin adayları yalnızca katalogdaki kimlik, başlık ve etiketlerdir. Sunucu seçimi doğrular ve altı alanlı karar nesnesine sabit gerekçeyi ekler. Geçersiz kararlar ve model hataları fallback klibini seçer.

Arayüz `GET /api/catalog/{clip_id}` ile doğrulanmış YouTube kaydını alır. IFrame API'ye başlangıç ve bitiş saniyelerini birlikte verir. Uygulama ayrıca oynatma süresini izler, bitişte durdurur ve yeniden oynatmada aynı aralığı yükler. YouTube başlangıcı yakındaki anahtar kareye alabilir. Oynatma engellendiğinde manuel Oynat düğmesi ve kaynak bağlantısı kullanılabilir. [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference)

Canlı Gemini'yi kullanmak için isteğe bağlı olarak `.env.example` dosyasını `.env` adıyla kopyalayıp `GEMINI_API_KEY` değerini ekle. Sunucuyu başlatmadan önce PowerShell'de `$env:DRAWING_REPLI_ENABLE_GEMINI = '1'` ayarla. Ücretsiz erişimi sınırlı mevcut proje ile varsayılan kipte devam edebilirsin.

## İçerik damıtma

İstenen 20 konu için önce Türkçe eğitimler arandı. 21 kaynaktaki gömme izni, oEmbed yanıtı ve seçilen aralıklardaki önizleme kareleri incelendi. Başlangıç ve bitiş sınırları klip süresine, yayıncının bölüm işaretlerine ve önizleme karelerine göre belirlendi. 21 kayıt korunuyor. Doğrulanmış altyazı metnine ulaşılamayan kayıtların transkript alanı `null`. [Klip ve manuel kontrol listesi](KATALOG_KONTROL.md)

Web başlığındaki [karakalem görseli](web/assets/graphite-study.webp), yerleşik ImageGen aracıyla üretildi ve WebP olarak kaydedildi. Üretim istemi

> Use case: illustration-story. Website hero illustration only, no UI. Wide 3:2 light warm ivory sketchbook page (#f7f2e9). Elegant fine graphite pencil academic still life study: a large shaded sphere and a drawing-pencil cube on a ground plane, a partly sketched classical eye and neat perspective construction lines, an actual dark graphite drawing pencil angled along the lower right. Fine visible hatching, sweeping curved construction strokes, delicate paper grain, restrained warm paper, a few understated terracotta red pencil marks. Strong black graphite accents while remaining airy. Composition fills the page with generous natural margins, subjects gathered toward center and right. Editorial art school notebook, realistic hand drawn texture. No text, no numbers, no typography, no logo, no frame.

## Test ve değerlendirme

```powershell
python -B -m pytest -q -rs -p no:cacheprovider
python -B eval.py
```

`0141fa8` commit'i 36 soruluk altın seti ilk eval öncesinde sabitledi. Set 20 normal, 6 sınır/belirsiz, 4 saldırı, 2 alan dışı ve 4 tekrar vakasını kapsıyor. Altı belirsiz sorunun isteğe bağlı model katmanına ulaştığı testte doğrulanır. Aynı set her yönlendiricide aynı sırayla kullanılır.

Çevrimdışı ölçüm 30/36 (**%83,33 Top-1**), %0 geçersiz kimlik, %36,11 fallback ve saldırılarda %100 fallback verdi. Yönlendirici 23 keyword ve 13 fallback kararı üretti. Son yerel denetimde ortalama karar süresi 0,08 ms, p95 0,15 ms. Model çağrısı olmadığından token ve sorgu maliyeti sıfır. Gecikme, hatalı seçimler ve her sorgunun sonucu [eval_report.md](eval_report.md) içinde.

- Ücretsiz Gemini projesiyle canlı karşılaştırma için `python -B eval.py --live --gemini-tier free` çalıştır. Mevcut proje HTTP 403 verdi. Koşu ilk API reddinde durdu ve canlı başarı, token ile ücret ölçümü açık bırakıldı.
- OpenRouter/Qwen 3.8 Flash bonus seçicisi aynı kataloğu ve JSON şemasını kullanır. Bu ortamda `OPENROUTER_API_KEY` bulunmadı. Bu ücretli modele çağrı yapmak için `.env` içinde ayrı OpenRouter anahtarı ve `--qwen --allow-paid` gerekir. Ücretli ölçüm ayrı onaya bağlıdır. [OpenRouter modeli](https://openrouter.ai/qwen/qwen3.8-flash)
- Bir raporu yeniden dosyaya almak için istediğin eval komutuna `--report <dosya>` ekle. Çevrimdışı çıktı ile canlı ölçüm çıktısını ayrı dosyalarda saklayabilirsin.

## Regresyon yöntemi

Katalog, yönlendirici, HTTP yanıtları, sağlayıcı şemaları ve eval hata durumları pytest ile doğrulanır. Playwright ile isteğe bağlı tarayıcı testi için `playwright` kurulu bir Python ortamında, sunucu çalışırken `python -B tests/browser_smoke.py --chrome "<Chromium yolu>"` komutunu kullan. Test, masaüstü ve mobil görünümü, klip sınırlarını, yeniden oynatmayı, otomatik oynatma engelini, fallback'i ve anahtarın tarayıcıya gönderilmediğini denetler. Oynatıcı bu regresyon testinde taklit edilir. Canlı Vercel adresindeki gerçek YouTube denemesinde 0–15 saniyelik dudak klibi yaklaşık 0,015 saniyede başladı ve 15,007 saniyede sona erdi. İki kaçış noktası klibinin 2 sn başlangıcı yaklaşık 2,02 sn’de gözlendi.

Ana karar motoru için üç zorunlu RED/GREEN döngüsünde RED commit'leri beklenen başarısızlığı, GREEN commit'leri aynı testin geçtiğini kaydeder. Her commit'in yeşil olması kuralı ile RED commit zorunluluğu aynı anda uygulanamadığı için yalnızca bu üç RED commit'i istisnaydı.

| Davranış | RED | GREEN |
| --- | --- | --- |
| Geçersiz klip kimliği | `0d3fcf5` | `8609c89` |
| Boş veya boşluk sorgusu | `8ca6a56` | `a4a8548` |
| Üretilmiş model alanlarının reddi | `74eb4d7` | `5ed2076` |

## Teslim

[PR #37](https://github.com/19ceng/repli-qa-v2/pull/37) taslak olarak açık. [Son denetim](TESLIM_DENETIMI.md) ve [80 saniyelik demo planı](DEMO.md) teslimle birlikte incelenebilir.

## AI Ajan Beyanı

- Codex, FastAPI proje iskeletinin, karar katmanlarının ve Türkçe web arayüzünün geliştirilmesinde kullanıldı.
- Codex, YouTube klip kataloğunu hazırlamaya, erişilebilir altyazıları araştırmaya ve eksik transkriptleri belgelemeye yardımcı oldu.
- Codex ile üç RED/GREEN döngüsü, pytest regresyonu, Playwright tarayıcı kontrolleri ve altın set değerlendirmesi yürütüldü.
- Codex, Vercel yapılandırmasını hazırladı, üretim yayını ve girişsiz erişimi doğruladı, teslim denetimini ve çekim planını yazdı.
- Kişisel doğrulama kaydı öğrenciye aittir. Bizzat kontrol ettiğin sonucu, fark ettiğin gerçek hatayı ve varsa yaptığın düzeltmeyi demo öncesinde kendi deneyimine göre bu maddeye ekle.
