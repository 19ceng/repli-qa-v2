# Mozart'a Sor v2 · Üretme, Seç!

Ruh hâline ve dinleme amacına göre Wikimedia Commons'taki klasik müzik icralarından gerçek bir 10–60 saniyelik alıntı seçer. Uygulama yanıt veya müzik üretmez; katalogdaki kliplerden birini seçer ve **router'ın döndürdüğü aynı `clip_id`'yi** çalar. Herhangi bir öneri terapötik/sağlık tavsiyesi değildir.

## Çalıştırma

Node.js 18+ gerekir. Proje klasöründe:

```bash
npm test
npm run eval
npm start
```

Ek paket gerekmez. `npm test` sözleşme ve güvenlik davranışlarını doğrular. `npm run eval` 25 altın senaryoyu tek komutla çalıştırıp `eval_report.md` dosyasını üretir. `npm start` sonrası `http://127.0.0.1:4173` adresini aç. Kayıtları dinlemek için internet bağlantısı gerekir.

## Karar akışı

Boş, aşırı uzun, prompt-injection/saldırı ve açıkça kapsam dışı sorular deterministik filtreden geçmeden modele gönderilmez. Belirgin ruh hâli anahtarları katalogdaki eşleşen parçalardan tekrar etmeyen rastgele bir klip seçer. Yalnızca belirsiz ama müzikle ilgili bir istek, sunucuda isteğe bağlı OpenRouter modeliyle katalogdaki `clip_id`'lerden birini seçebilir. Model JSON'u şema ve katalog üyeliğiyle doğrulanır; hata veya bilinmeyen kimlik güvenli yedeğe gider. Gerçek API anahtarı yalnızca sunucu ortam değişkeninde tutulur; istemciye gönderilmez.

## Katalog ve kaynakların işlenmesi

22 klip aralığı, kaynak ve lisans sayfaları önceki Mozart'a Sor sürümünde incelenmiş 12 Wikimedia Commons icrasından küratörlükle seçildi; 10 ek klip aynı icraların ikinci 30 saniyelik aralığıdır. Kaynak havuzu ve her iki zaman aralığı elle seçildi; bu sözsüz klasik eserlerde konuşma dökümü olmadığı için ASR kullanılmadı. 22 katalog satırının kaynak, lisans, etiket ve 30 saniyelik aralık alanları teslim öncesi elle kontrol edildi. Alıntılar Commons'tan yayın anında çalınır; ses dosyaları projeye indirilip tekrar yayımlanmaz. Kayıtlar sözsüz olduğu için `transcript` alanı gerçek durumu “bu aralıkta konuşma yok” diye kaydeder; var olmayan sözler üretilmez. CC BY/CC BY-SA atıfları arayüzde görünür.

## Tekrarlama / regresyon yöntemi

`tests/router.test.js` katalog aralığını, boş soruda model çağrılmamasını, katalog dışı model kimliğinin reddini ve LLM seçiminin tam olarak çalınmasını kontrol eder. `tests/golden_eval.json` 12 normal, 5 belirsiz/sınır, 5 saldırı veya kapsam dışı, 3 aynı niyetin farklı ifade biçimlerinden oluşur. Eval doğruluğu kategoriye değil `expected_clip_id` değerine göre hesaplar. Rapor yalnızca ölçülen yerel deterministik sonucu içerir; API anahtarıyla canlı model ölçümü yapılmadı.

## Canlı demo

- Canlı uygulama: [Mozart'a Sor](https://mozarta-sor-241478026.vercel.app). OpenRouter ile belirsiz soruların ek yönlendirmesi için `OPENROUTER_API_KEY` isteğe bağlıdır; anahtar yoksa güvenli deterministik fallback çalışır.
- 60–90 saniyelik v2 demo videosu: **Kaydedilecek.** Videoda canlı URL, bekleme döngüsü, normal soru, belirsiz soru, saldırı sorusunda fallback ve eval raporu gösterilmelidir.

## AI Ajan Beyanı

- Codex'i teslim ölçütlerini okuyup SPEC, testler, yönlendirici, katalog uyarlaması, arayüz ve eval raporu hazırlamak için kullandım.
- İlk anahtar eşlemesi `ask` sözcüğünü `başka` içinde bulup isteği romantik sınıfına yönlendiriyordu; bu hatayı test sorusunda yakalayıp eşleşmeyi kelime başlangıcına göre düzelttim.
- Test öncelikli geçmiş için önce sözleşme ve testleri ekledim; ilk `npm test` çalıştırması katalog modülü henüz yokken başarısız oldu, uygulama eklendikten sonra 7 test geçti.
- Uygulamayı farklı ruh hâlleriyle test ederken her istekte aynı parçanın önerildiğini fark ettim ve bunu Codex'e bildirdim. Ruh hâline uygun, her istekte değişebilen parça seçimini sağlayacak düzenlemeleri birlikte yaptık.
- `npm run eval` ile 25 sabit soruyu koştum; bu çalışma yalnızca yerel deterministik modu ölçer, canlı LLM doğruluğu veya maliyeti iddia etmez.
