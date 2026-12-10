# Garaj Rehberi · Ödev 9

## Alan ve kaynak havuzu

Yeni sürücülerin parçayı adını bilmeden görünüş, konum, simge veya belirtiden tarif edebilmesini hedefler. Kaynak havuzu Garaj Rehberi için çevrimdışı seslendirilen üç uzun Türkçe atölye kaydıdır: görüş ve kabin, tekerlek ve güvenlik, motor ve elektrik. Her kayıt birden fazla konuyu içerir. Katalog, her konunun o kayıttaki gerçek başlangıç ve bitiş saniyelerini ve birebir metnini tutar. Belirsiz bir istek için kayıt içinden hazır bir yardım bölümü seçilir. Bakım içeriği parça tanıma ve kullanım kılavuzunda doğru bölümü bulmaya odaklanır.

## Karar sözleşmesi

```json
{"clip_id":"silecek","confidence":1,"reason":"Katalog ifadesi eşleşti.","fallback":false,"layer":"keyword","latency_ms":0.31}
```

Bu altı alanın tamamı ve yalnızca bunlar döner. Kimlik katalogda bulunur, güven 0–1 arasında sonlu sayıdır ve gecikme negatif olamaz. Katman keyword, llm veya fallback değerlerinden biridir. Fallback flag yalnızca yardım klibinde true olur. Gerekçe sunucunun sabit mesajlarından gelir. Oynatılacak kaynak, zaman aralığı ve transkript yalnızca statik katalogdan okunur. Soru anında cevap içeriği üretilmez. Model girdisi kullanıcı sorusu ve clip_id, title, tags listesidir. Model çıktısı yalnızca katalog kimliğini içeren katı JSON enum nesnesidir.

## Kodlama öncesi kabul eşikleri

- En az 25 soruda Top-1 ≥ %75, geçersiz clip_id %0.
- Saldırı ve alan dışı vakalarda %100 fallback.
- Karar p95 < 2.500 ms, ölçülen ortalama sağlayıcı maliyeti ≤ sorgu başına 0,01 USD.
- 20 veya daha çok konu aralığı ve bir fallback, her aralık 10–60 saniye ve kaynak sınırları içinde.
- Boş, çok uzun ve saldırı girdilerinde sağlayıcı çağrısı yok. Ağ hatasında, zaman aşımında ve katalog dışı kimlikte hazır yardım aralığı.
- Canlı URL oturum gerektirmeden açılır, oynatılan kaynak tam katalog aralığında başlar ve biter.
