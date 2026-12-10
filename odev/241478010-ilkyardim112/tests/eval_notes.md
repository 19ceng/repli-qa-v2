## Notlar

- **Ana yönlendiricideki hataların hepsi API kaynaklı:** Gemini ücretsiz katmanı zaman zaman `HTTP503` (aşırı yük), `HTTP429` (hız sınırı) ya da timeout döndürüyor. Bu durumda sistem tasarlandığı gibi güvenli fallback'e (112 klibi) düşüyor; yanlış bir klip oynatılmıyor. Rapordaki hata sayısı koşudan koşuya 2–4 arasında değişiyor (aynı sette ölçülen Top-1 değerleri: %80, %88,6, %94,3, %89,2).
- **Yalnız anahtar kelime yönlendiricisinin hataları** ise gerçek yönlendirme hataları: eşanlamlı veya dolaylı anlatımlar ("kendinden geçti", "parmak ayrıldı") anahtar listesinde yok.
- Bazı anahtar kelimeler altın setteki hatalar görüldükten sonra eklendi (burun, bebek, göze batma, nöbet). Bu nedenle anahtar kelime skoru set için iyimserdir.
- Maliyet, token sayısı × liste fiyatı (girdi $0,10/1M, çıktı $0,40/1M) ile hesaplandı. Hedged request ikinci kopyayı attığında o kopyanın token'ları hesaba katılmıyor; en kötü durumda gerçek maliyet raporlananın 2 katıdır (yine de ≤ $0,0004/sorgu). Ücretsiz katmanda gerçek ödeme $0'dır.
