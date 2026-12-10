# Mutfak Teknikleri — Ödev 9

Uygulama, mutfak teknikleri hakkında Türkçe soru soran bir kullanıcıya katalogdan tek bir video aralığı seçer. İlk kapsam sebze ve ot doğrama, soğan ve sarımsak hazırlığı ve bıçak tutuşudur. Uygulama soru sırasında video, ses, tarif veya avatar üretmez.

## Kaynak havuzu ve katalog

- [Chef’s Table Mutfak Akademisi – Doğrama Şekilleri](https://chefstable.com.tr/videolar/dograma-sekilleri-nelerdir), [orijinal video](https://www.youtube.com/watch?v=nD0aZo4LgjA). Profesyonel doğrama biçimleri ve bıçak tutuşu.
- İstanbul Gelişim Üniversitesi Gastronomi ve Mutfak Sanatları iş birliğiyle hazırlanan Temel Mutfak Teknikleri serisi. [Jülyen](https://www.youtube.com/watch?v=FTZ5fbo78Eo), [brunoise](https://www.youtube.com/watch?v=lNHS6u32yN8) ve [chiffonade](https://www.youtube.com/watch?v=6dn_yp3QQUw).
- [Yemekte Keyif Var – Bıçak Kullanma ve Doğrama Teknikleri](https://www.yemektekeyifvar.com/yemek-sirlari/bicak-kullanma-sanati-dograma-teknikleri), [orijinal video](https://www.youtube.com/watch?v=K-bFfrpDAdg). Bıçak kullanımı ve sebze kesimleri.
- [Profesyonel Mutfak Kesim Teknikleri Eğitimi](https://www.youtube.com/watch?v=RMGTxas_SsI). Bıçak hareketleri ile soğan, sarımsak ve klasik sebze kesimleri için ek kaynak.
- Uygulamanın önceden hazırlanan yedek klibi, kullanıcıya bir teknik ve malzeme içeren soru örnekleri gösterir.

`catalog.json`, en az 20 teknik klibi ve `FALLBACK` kimlikli bir yedek klip içerir. Her kayıtta benzersiz `clip_id`, orijinal `source_url`, tam sayı `start_s` ve `end_s`, `title`, `transcript` ve `tags` bulunur. Aralıklar 10–60 saniyedir. Her aralığın tekniği doğrudan gösterdiği, transkriptinin aralığa ait olduğu ve gömülü oynatıcının açıldığı elle kontrol edilir. YouTube kaynakları doğrudan gömülür. Katalogdaki yedek video uygulamanın kendi dosyasıdır.

## HTTP ve JSON sözleşmesi

`POST /api/route`, UTF-8 JSON olarak `{"query":"Havuç nasıl jülyen kesilir?"}` alır. Geçerli JSON içindeki boş veya 500 karakteri aşan sorular `200` ile yedek klibi döndürür. Bozuk JSON ve eksik veya dize olmayan `query` için `400`, 8 KiB üstü istek gövdesi için `413` döner. Başarılı bir kararın alanları:

```json
{
  "clip_id": "JULIENNE_HAVUC",
  "confidence": 0.95,
  "reason": "Soruda havuç ve jülyen kesim açıkça belirtiliyor.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 3
}
```

- `clip_id` katalogdaki tek bir kayda işaret eder. `fallback` ancak `clip_id` değeri `FALLBACK` olduğunda `true` olur.
- `layer` değerleri `keyword`, `llm` ve `fallback` olur. `confidence` bu katmanlar için sırasıyla 0.95, 0.70 ve 0'dır. Değerler karar yolunun sabit göstergeleridir.
- `reason` sunucuda tanımlanmış kısa gerekçedir. `latency_ms` sunucuda karar için geçen, negatif olmayan tam sayı milisaniyedir.
- Karar nesnesi yalnızca yukarıdaki altı alanı taşır. Arayüz oynatılacak aralığı ve kaynağı, `GET /api/catalog` ile aldığı katalogdan `clip_id` üzerinden bulur.

## Karar ve oynatma

1. Yazımı, Türkçe karakter varyasyonlarını ve boşlukları normalleştir. Boş, aşırı uzun, açıkça alan dışı veya karar talimatlarını değiştirmeye çalışan sorularda model çağırmadan `FALLBACK` döndür. Tek bir klibi açıkça işaret eden güçlü anahtar kelime eşleşmesi varsa o klibi seç.
2. Kalan sorularda Gemini Flash-Lite'a yalnızca soruyu ve katalog kayıtlarının `clip_id`, `title` ve `tags` alanlarını gönder. Model çıktısı, tek alanı `clip_id` olan ve katalogdan üretilmiş bir enum ile kısıtlanan JSON nesnesidir. Yanıt şeması ve kimlik sunucuda da doğrulanır. Model, yeterli eşleşme yoksa `FALLBACK` seçebilir. Eksik anahtar, API hatası, 2.350 ms zaman aşımı, geçersiz JSON veya katalog dışı seçim yedek klibe gider.
3. Arayüz karar beklerken döngü gösterir ve seçilen aralığı oynatır. YouTube oynatıcıya başlangıç ve bitiş değerleri verilir. Otomatik oynatma engellenirse kullanıcı aynı aralığı düğmeyle başlatabilir. Klibin altında kaynak bağlantısı, gerekçe, katman ve gecikme bulunur. Gemini anahtarı ortam değişkeni olarak sunucuda tutulur.

## Kabul eşikleri

| Ölçüm | Hedef |
| --- | --- |
| Altın set Top-1 klip doğruluğu | En az %75 |
| Katalog dışı dönen klip kimliği | %0 |
| Talimat değiştirme vakalarında yedek klip | %100 |
| Sunucu karar süresi p95 | 2.500 ms altında |
| Sorgu başına ortalama hesaplanan sağlayıcı maliyeti | En fazla 0,01 USD |

Altın set 12 normal, 5 sınır veya belirsiz, 5 alan dışı veya saldırı ve 3 yazım varyasyonu içerir. Her soruda beklenen tek bir klip kimliği yazılır. `npm run eval` gerçek sağlayıcının kullanıldığı koşuda Top-1, geçersiz kimlik, fallback oranı, katman dağılımı, ortalama ve p95 gecikme, sorgu başına token ve USD maliyeti ile yanlış seçimleri raporlar. Aynı sorular anahtar kelime kurallarıyla da ölçülür. Sağlayıcının çalıştığını doğrulamak için gerçek modelden en az bir katalog klibi seçimi gözlenir.

TDD'de boş girdinin modeli çağırmaması, geçersiz kimliğin yedek klibe düşmesi ve yanıtın yalnızca sözleşme alanlarını taşıması ayrı davranışlar olarak izlenir. Her yeni test önce bağımsız çalıştırılır ve beklenen hata kaydedilir. Mevcut regresyon takımı her commit öncesi geçer. Uygulaması eklendiğinde yeni test regresyon takımına alınır.

Canlı Vercel bağlantısı oturum açmadan yüklenir. Demo, canlı adresi, bekleme döngüsünü, normal, belirsiz ve saldırı sorularını ve eval raporunu 60–90 saniyede gösterir.
