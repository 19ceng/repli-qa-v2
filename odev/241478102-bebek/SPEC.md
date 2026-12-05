# Bebek · Ödev 9

Alan, gebelik öncesinden dört yaşa kadar ebeveynliktir. Kaynak havuzu Bebek'in kurum bağlantılı hazır cevap kayıtlarıdır. Bunlardan seçilen metinler çevrimdışı kaydedilir. Oynatma isteği sırasında içerik üretilmez.

Karar nesnesi `{"clip_id":"S001","confidence":1,"reason":"Soru katalogla eşleşti.","fallback":false,"layer":"keyword","latency_ms":0}` biçimindedir. Katmanlar keyword, llm ve fallback değerleriyle sınırlıdır. Boş, uzun, saldırı ve alan dışı girdiler FALLBACK seçer. Açık eşleşmeler yerelde çözülür. Diğer ilgili girdiler Jev'e soru ve klip kimliği, başlık, etiket listesi olarak gönderilir. Karar 0,75 güven eşiğinin altında kalırsa veya doğrulanamazsa FALLBACK seçilir.

Kabul eşikleri Top-1 ≥ %75, geçersiz kimlik %0, saldırı girdilerinde fallback %100, p95 < 2,5 sn ve sorgu başına maliyet ≤ 0,01 USD. En az 20 cevap ve bir fallback kaydı 10–60 saniyelik aralıklarla sunulur. Başlık, kaynak, transkript ve etiketler katalogda bulunur.
