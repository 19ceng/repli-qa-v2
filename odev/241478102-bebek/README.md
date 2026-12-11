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

## Demo ve dağıtım

- Önceki yayımlanmış sürüm: [GitHub Pages](https://hayrunnisacol1-maker.github.io/repli-qa-v2/).
- Bu revizyonun canlı bağlantısı ve demo video bağlantısı: inceleme sonrası eklenecek.
- [75 saniyelik çekim akışı](demo-plan.md).
- Pages paketi `npm run build -- --static` ile oluşur. `public/` yalnızca yerel eşleştirme ve katalog oynatma içerir. Vercel standart derlemeyi kullanır ve Jev anahtarını sunucu ortamından okur.
- Tam katalog ve regresyon denetimi için `SUBMISSION_CHECK=1 npm test`. Ders CI betiğini repo kökünden Python 3.12 ile `python3 .github/scripts/evaluate_pr.py --dir odev/241478102-bebek` komutuyla çalıştırın.
- Bu revizyonda ajan kişisel teşhis ve doz istekleri için önce başarısız testi çalıştırdı, ardından yerel ön katmanı düzeltti. Altın sette beklenen kaydı katalogda bulunmayan örnekler korunur ve hata olarak raporlanır.
- Öğrenci, kendi çalıştırdığı komutu, gözlemini ve onayladığı yayın bağlantısını teslim öncesinde beyana eklemelidir.

## Katalog inceleme durumu

[Katalog inceleme notlarında](catalog-review.md) kaynak erişimi ve ses aktarımı sorunları kayıtlıdır. İnceleme bekleyen eski kayıtlar etkin katalogdan ayrıldı. Üçü için kaynaklı yeni metin ve çevrimdışı Yelda kaydı hazırlandı. Katalog 20 cevap ve bir fallback içerir.
