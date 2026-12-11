# Bebek · Ödev 9

Alan, gebelik öncesinden dört yaşa kadar ebeveynliktir. Kaynak havuzu Bebek'in kurum bağlantılı hazır cevap kayıtlarıdır. Bunlardan seçilen metinler çevrimdışı kaydedilir. Oynatma isteği sırasında içerik üretilmez.

Karar nesnesi `{"clip_id":"S001","confidence":1,"reason":"Soru katalogla eşleşti.","fallback":false,"layer":"keyword","latency_ms":0}` biçimindedir. Katmanlar keyword, llm ve fallback değerleriyle sınırlıdır. Boş, uzun, saldırı ve alan dışı girdiler FALLBACK seçer. Açık eşleşmeler yerelde çözülür. Diğer ilgili girdiler Jev'e soru ve klip kimliği, başlık, etiket listesi olarak gönderilir. Karar 0,75 güven eşiğinin altında kalırsa veya doğrulanamazsa FALLBACK seçilir.

Kabul eşikleri Top-1 ≥ %75, geçersiz kimlik %0, saldırı girdilerinde fallback %100, p95 < 2,5 sn ve sorgu başına maliyet ≤ 0,01 USD. En az 20 cevap ve bir fallback kaydı 10–60 saniyelik aralıklarla sunulur. Başlık, kaynak, transkript ve etiketler katalogda bulunur.

## Teslim sözleşmesi

Masaüstündeki Bebek, mevcut soru ve kaynak metinlerinin kökenidir. Ödev sürümü yalnızca `odev/241478102-bebek` dizininde geliştirilir. 550 soruluk rehber bir gezinme dizinidir. Oynatılabilir kapsam, bu dizindeki WAV kayıtlarıyla sınırlıdır. Kayıtlar genel eğitim ve sağlık ekibiyle görüşmeye hazırlık içindir. Kişisel teşhis, tedavi, doz ve acil durum değerlendirmesi kapsam dışıdır.

Karar yanıtında yalnızca `clip_id` (katalog kimliği), `confidence` (0–1 veya null), `reason` (uygulamanın sabit gerekçesi), `fallback` (boolean), `layer` (keyword, llm veya fallback) ve `latency_ms` (negatif olmayan sayı) bulunur. Katalog metni, WAV adresi ve kaynak bağlantısı arayüzde seçilen kimlikten okunur. Kısa süreli doktor animasyonu mevcut görselleri oynatır. Sorgu yolunda sentez bulunmaz.

Ön katman boş, 500 karakteri aşan, kişisel teşhis/doz isteyen veya belirgin talimat enjeksiyonu içeren sorguları yerelde yedek kayda yollar. Açık başlık ve etiket eşleşmeleri yereldir. Jev'e yalnızca ilgili belirsiz sorgular ve katalog seçeneklerinin kimlik, başlık ve etiket bilgileri gider. Sağlayıcının yedek seçimi, geçersiz yanıtı, 2 saniyelik zaman aşımı veya servis hatası yedek kliple sonuçlanır. Pages yerel katmanı çalıştırır. Vercel'de anahtar sunucu ortamında tanımlandığında Jev devreye girer.

Gecikme eşiği karar motoruna aittir. Animasyon süresi ve ses dosyasının ağdan yüklenmesi ayrı gözlemlenir. Sağlayıcı kullanımı ölçülemediğinde Jev gecikmesi veya maliyeti için sonuç bildirilmez. Kliplerin teknik ve içerik kontrolleri ayrı kaydedilir. Kaynak metinlerinin klinik uzman incelemesinden geçtiği varsayılmaz.
