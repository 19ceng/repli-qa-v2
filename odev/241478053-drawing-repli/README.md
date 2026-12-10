# drawing-repli

YZM301 Ödev 9 · 241478053

Türkçe çizim tekniği sorularını önceden hazırlanmış eğitim videolarına yönlendirir. [SPEC.md](SPEC.md) karar sözleşmesini ve kabul ölçütlerini tanımlar.

## Yerel kurulum

Ödev klasöründe PowerShell ile çalıştırın.

```powershell
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn app:app
```

`POST /api/route` bir `query` metni alır ve altı alanlı karar nesnesini döndürür. `GET /api/catalog/{clip_id}` o kimliğin kaynak URL'sini ve oynatma aralığını katalogdan verir. Çevrimdışı kullanım için anahtar gerekmiyor.

Canlı Gemini için `.env` içindeki `GEMINI_API_KEY` alanını doldurun ve uygulamayı yeniden başlatın. Varsayılan model `gemini-3.8-flash`. `GEMINI_MODEL` ile `gemini-3.5-flash-lite` da seçilebilir. Karar isteği, model görünümünde Türkçe etiketlerin aynı anlama gelen karaktersiz kopyalarını birleştirir. Kaynağın URL'si, video, transkript ve karar gerekçesi modele gönderilmez. Tek çağrı ve 2000 ms süre sınırı uygulanır. Çağrıdan önce yayımlanmış standart metin tarifeleriyle konservatif bir maliyet üst sınırı hesaplanır. Sağlayıcı döndürdüğünde giriş, çıkış, düşünme ve toplam token sayıları değerlendirme için tutulur. [Gemini model belgesi](https://aistudio.google.com/docs/models/gemini-3.8-flash) · [Resmi fiyatlandırma](https://aistudio.google.com/docs/pricing#gemini-3.8-flash)

## Çevrimdışı içerik damıtma

İstenen 20 konu için önce Türkçe YouTube eğitimleri arandı. Katalogdaki 21 kaynakta YouTube oynatma durumu, gömme izni ve oEmbed yanıtı kontrol edildi. Kısmi klipleri belirlemek için yayıncı zaman damgası, zaman damgalı bölüm notu veya YouTube önizleme kareleri kullanıldı. Medya orijinal YouTube oynatıcısında kalır. Fallback klibi “Genel giriş” olarak sunulacak.

Seçili kliplerin 17'sinde altyazı izi belirlendi ve zamanlı metin yanıtı boş döndü. Dördünde iz listelenmedi. İkinci incelemede YouTube erişimi HTTP 429 ile sınırlandı. Fikriyat'ın aynı ders için açık yayıncı sayfasında zamanlı transkript bulunmadı. Proko'nun altyazı listelenen genel giriş dersi incelendi. Yayıncı ve YouTube sürümlerinin süreleri farklı olduğundan klip sınırları eşleştirilemedi. 21 mevcut kayıt korundu ve `transcript` alanları `null` kaldı. Kayıtların hiçbirine konuşmasız etiketi verilmedi. Her klibin altyazı durumu ve açık manuel oynatma kontrolleri [KATALOG_KONTROL.md](KATALOG_KONTROL.md) içinde. [Fikriyat ders sayfası](https://www.fikriyat.com/webtv/fikriyat-akademi/karakalem-dersleri-i-1-bolum-cizgi-alistirmalari) · [Proko yayıncı sayfası](https://www.proko.com/course-lesson/learning-how-to-draw) · [YouTube altyazı izinleri](https://developers.google.com/youtube/data/reference/rest/v3/captions/download)

## Test ve eval

```powershell
python -B -m pytest -q -rs -p no:cacheprovider
python -B eval.py --report eval_report.md
```

Katalog, yönlendirici, FastAPI ve resmi SDK'nın HTTP istekleri ağsız test edilir. SDK'nın HTTP taşıması testte taklit edilir. 35 soruluk altın setin çevrimdışı sonuçları [eval_report.md](eval_report.md) dosyasında. Canlı denemeyi ayrı çalıştırın.

```powershell
$env:DRAWING_REPLI_LIVE_TEST = '1'
python -B -m pytest -q -rs -k real_gemini_integration
python -B eval.py --live
```

## TDD geçmişi

RED commit'inde yeni testin beklenen nedenle başarısız olması gerekir. Her commit'in yeşil olması kuralıyla bu şart aynı commit'te karşılanamaz. Bu nedenle yalnızca aşağıdaki üç zorunlu RED commit'inde başarısız test kaydedildi. Her GREEN commit'inden önce tüm testler geçti. İlgili RED testi GREEN commit'inde aynen korundu.

| Davranış | RED ve gözlenen hata | GREEN |
| --- | --- | --- |
| Geçersiz klip kimliği | `0d3fcf5` · katalog dışı kimlik döndü | `8609c89` |
| Boş ve boşluk sorgusu | `8ca6a56` · model her iki vakada çağrıldı | `a4a8548` |
| Üretim yasağı | `74eb4d7` · ek metin ve URL taşıyan model seçimi kabul edildi | `5ed2076` |

Ardından `tests/test_router.py` kapsamı genişletildi. FastAPI testleri ve gerçek SDK'nın taklit HTTP taşıması için ayrı dosyalar eklendi. Testte, SDK 3.9.0'ın gönderdiği `thinking_level` anahtarı doğrulanır. LOW beklentisi korunur.

## AI Ajan Beyanı

- OpenAI Codex, v2 referansını incelemek ve hazırlık dalını oluşturmak için kullanıldı.
- Codex, YouTube kaynak denetimine, katalog testlerine, TDD commit'lerine ve Gemini katmanına yardımcı oldu.
- Öğrencinin incelemesi ve varsa yakalayıp düzelttiği ajan hatasının kaydı bekleniyor.
