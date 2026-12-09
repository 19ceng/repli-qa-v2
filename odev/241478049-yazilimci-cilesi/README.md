# Yazılımcı Çilesi & Kariyer Rehberi (`repli-qa` v2)

YZM301 Ödev 9 kapsamında **"Decision, not Generate"** ilkesiyle geliştirilmiş video kesit seçici sistem. Kullanıcı sorusu geldiğinde hiçbir metin, ses veya video üretilmez; önceden damıtılmış 21 kliplik katalogdan en uygun 23–57 saniyelik YouTube kesiti seçilip tam saniye aralığında (`start_s`–`end_s`) gömme oynatıcıda başlatılır.

## Kurulum ve Çalıştırma (3 Komut)

    cd odev/241478049-yazilimci-cilesi
    npm test
    npm run eval

*(Opsiyonel LLM katmanı için `.env.example` dosyasını `.env` olarak kopyalayıp `GEMINI_API_KEY` değerini tanımlayabilirsiniz.)*

## Katalog Damıtma Süreci

Katalog oluşturulurken yazılım mühendisliği, iş bulma ve geliştirici rutinleri üzerine 7 Türkçe YouTube videosunun otomatik zaman damgalı altyazı ve transkript kayıtları incelendi. Her videoda tek bir soruya odaklanan, 23–57 saniye uzunluğundaki konuşma aralıkları belirlenerek `start_s` ve `end_s` değerleri çıkarıldı. Toplam 20 ana klip ve 1 yedek (fallback) klibin tamamının başlangıç–bitiş saniyeleri, gömme oynatıcıda cümle ortasında kesilmeyecek şekilde tek tek elle kontrol edildi.

## TDD ve Regresyon Yöntemi

Geliştirme sürecinde Sommerville 8.2 TDD yaklaşımı izlendi: karar motorunun 3 temel davranışı (katalog dışı `clip_id` durumunda fallback, boş girdinin LLM'e gitmeden fallback'e düşmesi ve üretim yasağı) önce `tests/decision.test.js` içinde kırmızı test olarak yazıldı ve commit edildi; ardından `src/decisionEngine.js` yazılarak testler yeşile çevrildi. Her commit öncesinde `npm test && npm run eval` komutları çalıştırılarak tüm birim testlerinin ve 26 soruluk altın setin yeşil kaldığı doğrulandı.

## AI Ajan Beyanı

- **Kullanılan adımlar:** `SPEC.md` sözleşme tasarımı, 21 kliplik `catalog.json` yapılandırması, iki aşamalı karar motoru (`src/decisionEngine.js`), eval koşucusu (`tests/run_eval.js`) ve Vercel arayüzünün (`index.html`, `api/decide.js`) oluşturulmasında AI kodlama asistanından yararlanıldı.
- **Eksik/hatalı tamamlanan durum:** Dosyalar PowerShell `Set-Content -Encoding UTF8` komutuyla yazdırıldığında JSON dosyalarının başına görünmez UTF-8 BOM karakteri eklendi ve testler ilk çalıştırmada `SyntaxError` verdi.
- **Fark etme ve düzeltme komutu:** Yerelde çalıştırılan `node --test odev/241478049-yazilimci-cilesi/tests/decision.test.js` komutuyla hata yakalandı; tüm dosyalar `System.Text.UTF8Encoding($false)` ile BOM'suz yeniden yazılarak test takımı yeşile geçirildi.