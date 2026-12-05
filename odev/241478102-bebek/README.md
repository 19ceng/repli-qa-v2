# Bebek · Ödev 9

Gebelik öncesinden dört yaşa kadar ebeveynlik sorularına hazır ses klibi seçer. Yanıt sırasında ses veya metin sentezi yapılmaz.

1. Yerel uygulama için `npm start`.
2. Birim testleri için `npm test`.
3. Altın set ve rapor için `npm run eval`.

TypeSafe anahtarı sunucunun `TYPESAFE_API_KEY` ortam değişkenine verilir. Anahtarsız yerel sürüm başlık ve etiket eşleşmesi ile fallback üzerinden çalışır. Vercel için proje kökünü bu klasöre ayarlayın ve aynı ortam değişkenini sunucu tarafında tanımlayın.

## Kataloğu hazırlama

Bebek'in önceden hazırlanmış kaynaklı yanıtlarından farklı dönemleri kapsayan metinler seçildi. Çevrimdışı ses kaydı için önceki Bebek sürümündeki onaylanmış kadın sesi referansı Chatterbox'a verildi. Katalogda her kaydın orijinal metin kaynağı, okunan metin ve WAV süresinden hesaplanan aralığı bulunur. Elle dinleme sayısı henüz kayda geçirilmedi.

## Regresyon

Değişiklikten sonra `npm test` ile karar sözleşmesi, boş girdi ve katalog dışı kimlik kontrol edilir. `npm run eval` güncel katalog üzerinden ölçümü yeniden üretir.

## AI Ajan Beyanı

- Codex, mevcut Bebek kaynak kayıtlarını kullanarak v2 karar katmanını, oynatıcıyı ve testleri hazırladı.
- Önceki sürümde servis durumunun etkin olması sesin çaldığını kanıtlamıyordu. Bu fark, gerçek ses isteği ve tarayıcı oynatma kontrolüyle ajan tarafından doğrulandı.
- Öğrencinin bizzat çalıştırdığı komut ve kendi doğrulaması teslim öncesinde kendisi tarafından eklenmelidir.
