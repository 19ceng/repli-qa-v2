# Mutfak Teknikleri

Türkçe bir mutfak tekniği sorusunu önceden tanımlanmış bir video aralığıyla eşleştirir. Açık eşleşmeleri anahtar kelime katmanı seçer. Diğer sorularda Gemini Flash-Lite, katalogdaki klip kimlikleri arasından seçim yapar.

## Kurulum

Node.js 22 gerekir. İstersen `.env.example` dosyasının bir kopyasını `.env` adıyla kaydedip `GEMINI_API_KEY` değerini ayarla. Açık anahtar kelime eşleşmeleri ve yedek klip, anahtar olmadan da çalışır.

```sh
npm start
```

[Uygulamayı yerelde aç](http://127.0.0.1:3000). Vercel kök dizini `odev/231118065-mutfak-teknikleri` olmalıdır. Gemini anahtarı Vercel'in sunucu ortam değişkenlerine eklenir.

## Katalog nasıl hazırlandı?

Temel Mutfak Teknikleri serisinde tek kesime ayrılmış videolar, Eno Bayram'ın eğitiminde bölüm başlangıçları ve soğan eğitimindeki zaman işaretleri kullanıldı. Her kayıt orijinal video bağlantısını ve 10–60 saniyelik aralığı içerir. Yirmi klibin başlangıç, orta ve bitişine yakın zamanlı önizleme kareleri görsel olarak incelendi. Bazı aralıklar, kapanış görüntülerini ve komşu teknikleri çıkarmak için daraltıldı. `transcript_kind: segment_summary` işaretli alanlar kaynak açıklamaları ve indekslenen bölüm özetlerinden yazıldı. Bu alanlar birebir altyazı yerine klip özeti içerir. Özgün 15 saniyelik yedek klibin ekran metni katalogda kayıtlıdır.

## Test ve eval

- `npm test` mevcut regresyon takımını çalıştırır ve her commit öncesi çalıştırılır.
- `npm run test:red`, kırmızı TDD commit'lerindeki bekleyen testi ayrı çalıştırmak içindir. Her düzeltmede yeni test gövdesine dokunulmadan regresyon takımına taşınır.
- `npm run eval` [eval raporunu](eval_report.md) 25 altın soruyla günceller. Canlı model ölçümü için `GEMINI_API_KEY` ayarlanır. `npm run eval -- --require-live` tam ölçümü ve kabul koşullarını zorunlu tutar.

## AI Ajan Beyanı

- Codex, sözleşmenin hazırlanmasına, katalog taslağına ve yönlendirici ile arayüzün kodlanmasına destek oldu.
- Kırmızı TDD koşularında beklenen hatalar `npm run test:red` ile gözlendi. Sonraki düzeltmeler `npm test` ile doğrulandı.
- Windows çalışma ortamında Node'un dosya yolu çözümlemesi izin hatasına takıldı. Ajan aynı testleri bu oturumda Node'un symlink seçenekleriyle yeniden çalıştırdı.
- Katalogdaki bölüm özetleri ve doğrulama durumu yukarıda belirtildi. Canlı Gemini ölçümünün durumu eval raporundan takip edilir.
