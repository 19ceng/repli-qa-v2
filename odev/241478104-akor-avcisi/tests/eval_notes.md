## Yorum (elle yazıldı)

**Maliyet: gerçek fatura 0 $.** Gemini ücretsiz katmanda kullanılıyor (faturalandırma tanımlı değil), Vercel Hobby planı da ücretsiz. Rapordaki `$` değerleri, aynı istekler `gemini-3.5-flash-lite` **ücretli katman liste fiyatıyla** (1M girdi token 0,30 $, 1M çıktı token 2,50 $; aistudio.google.com/docs/pricing, 2026-12-06) gönderilseydi oluşacak en kötü durum maliyetidir. LLM'e giden bir sorgu ≈ 1.020 girdi + 17 çıktı token ≈ **0,00035 $**; bunun neredeyse tamamı katalog menüsü (23 satır `clip_id | başlık | etiket`). Sorguların %54,5'i anahtar kelime katmanında 0 token ile çözüldüğü için ortalama 0,0001 $'a iniyor. Eşik 0,01 $; yani yaklaşık 30 kat altındayız.

**Yöntem ve dürüstlük notu.**
- Altın set, LLM ile hiç koşulmadan önce yazıldı ve sonra değiştirilmedi.
- Anahtar kelime kuralları birim testleriyle geliştirildi, altın sete bakılarak ayarlanmadı.
- **Tek istisna:** İlk ölçümde B04 (`"F"`) sorusunun guard tarafından "boş girdi" sayıldığı görüldü. Bu, SPEC'e aykırı bir hataydı (tek harflik akor adı boş girdi değildir) ve TDD ile düzeltildi (`6a07764` kırmızı → `4164e0d` yeşil). Bu düzeltme anahtar kelime-yalnız skoru %72,7'den %75,8'e çıkardı.

**Yanlışların analizi.**
- **N05 · "Si minör akoru barreli mi basılıyor?" → `BARE_MANTIGI`.** Kavram kuralları akor ayrıştırmasından önce çalışıyor; bu sıra "F akoru zor" sorusunu kolay F'ye götürmek için bilinçli seçildi. Bedeli şu: soruda hem bir akor adı hem "barre" geçtiğinde genel barre klibi kazanıyor. Doğru davranış, iki sinyal çatıştığında kararı LLM'e bırakmak olurdu.
- **N08 · "F akorunu bir türlü temiz çalamıyorum, daha kolay bir yolu var mı?" → `AKOR_F`.** Kolay F kuralı "zor / basamıyorum" gibi kalıpları tanıyor, ama "temiz çalamıyorum" ve "kolay bir yolu" ifadelerini tanımıyor. Akor ayrıştırıcı "F" görünce deterministik olarak karar verdiği için soru LLM'e hiç ulaşmadı. Bu, deterministik katmanın bilinen riski: **emin olmadığı halde emin davranmak.**
- **B05 · "Gitara yeni başladım, akorlardan önce neyi bilmem lazım?" → `FALLBACK_ISTEK`.** LLM temkinli davranıp "uygun klip yok" dedi. Beklenen `AKOR_NEDIR` tartışmaya açık bir sınır etiketiydi; katalogda gerçekten "nereden başlamalı" klibi yok.

**Canlıda gözlenen geçici fallback.** Demo videosunun ilk kayıt denemesinde, normalde LLM'in doğru çözdüğü "Gitarın tellerini nasıl ayarlarım, sesi çok kötü" sorusu canlı sitede bir kez `FALLBACK_ISTEK` döndü. Hemen ardından aynı soru üç kez denendi ve üçünde de LLM doğru klibi ~0,6 sn'de seçti. Gerekçe alanı o denemede kaydedilmediği için neden doğrulanamadı. En olası açıklama, sunucusuz fonksiyonun soğuk başlangıcı ile Gemini çağrısının 2,5 sn'lik `LLM_TIMEOUT_MS` sınırını aşması. Sistem tasarlandığı gibi davrandı (çökmedi, güvenli fallback verdi); ama kullanıcı açısından bu bir **yanlış negatif**. Bir sonraki adım: canlı isteklerde fallback gerekçesini loglamak ve soğuk başlangıç oranını ölçmek.

**Sonraki adım (altın sete göre değil, ilkeye göre):** Bir sorguda hem kavram hem akor sinyali varsa deterministik karar vermek yerine LLM'e bırakmak. Bu değişiklik önce yeni birim testleriyle (çatışma örnekleri) yazılmalı; altın set ancak ondan sonra yeniden koşulmalı.
