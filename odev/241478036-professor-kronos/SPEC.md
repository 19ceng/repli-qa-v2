# Profesör Kronos — Ödev 9 şartnamesi

## Amaç ve kaynak havuzu

Tema uzay ve astronomidir. Kronos laboratuvarı, sesli bekleme döngüsü ve portal geçişi korunur. Her soru, önceden kataloglanmış bir kaynak aralığını veya yerel fallback klibini seçer. Soru anında metin, ses, video veya avatar üretilmez.

Kaynak havuzu NASA Goddard Scientific Visualization Studio’nun astronomi konulu, yayıncı altyazılı uzun videolarıdır. Her aralık 10–60 saniye sürmeli. En az 20 cevap aralığının resmi sayfası, zaman kodlu altyazısı ve gömülü tarayıcı oynatması doğrulanır. Uzak kaynak akışının seek gecikmesi nedeniyle izin verilen görüntü, özgün zaman aralığına önceden kesilir ve sessiz olarak sunulur. Türkçe transkript seçili altyazının önceden hazırlanmış anlam aktarımıdır. YouTube videosu indirilmez veya yeniden yüklenmez. Yerel fallback, 20 cevap aralığına dahil edilmez.

## API sözleşmesi

`POST /api/route` gövdesi `{"question":"Bir kara deliğin olay ufku nedir?"}` biçimindedir. Ayrıştırılamayan JSON, HTTP 400 ve fallback şeması döndürür.

| Alan | Tür | Kural |
|---|---|---|
| `clip_id` | string | Katalogda bulunan cevap kimliği ya da `FALLBACK_01` |
| `confidence` | number | 0–1 arası sonlu sayı, fallback için 0 |
| `reason` | string | Sabit, sunucu kontrollü Türkçe gerekçe |
| `fallback` | boolean | Yerel fallback seçildiğinde true |
| `layer` | string | `rules`, `llm` veya `fallback` |
| `latency_ms` | number | Negatif olmayan karar gecikmesi |

Kurallar önce çalışır. Boş, 300 karakterden uzun, saldırı niteliğindeki veya konu dışı girdi modele gitmez. Belirsiz adaylarda OpenRouter üzerinden tek bir hafif model kullanılır. Modele soru ve yalnızca `clip_id`, `title`, `tags` alanlarından oluşan aday listesi verilir. Aday enum’u ve yerel şema doğrulanır. Anahtar yoksa, model hata verirse, 1.500 ms geçerse veya seçim geçersiz/düşük güvenliyse yerel fallback döner. Ham soru ve serbest model çıktısı arayüze aktarılmaz.

## Kabul eşikleri ve doğrulama

- 20 doğrulanmış cevap aralığı ve bir fallback. Tarayıcıda doğru başlangıç, bitiş, bekleme ve kaynak/katman/gecikme bilgileri doğrulanır.
- En az 25 eval vakası. Asgari dağılım 12 normal, 5 sınır, 5 saldırı veya konu dışı, 3 eş anlamlı yazım.
- Anahtarsız Top-1 ≥ %80, geçersiz kimlik %0, adversarial fallback %100.
- Eval, Top-1, geçersiz kimlik ve fallback oranları, katman dağılımı, ortalama ve p95 gecikme, sorgu başına token/maliyet ve yanlış seçimleri raporlar. Simülasyon ve canlı model ayrı gösterilir.
- Yeni sözleşme testleri önce beklenen nedenle kırmızı çalıştırılır, sonra uygulama düzeltilip takım yeşil koşturulur. Ayrı kırmızı commit ile her commit öncesi yeşil takım koşulları çakıştığından kırmızı çalıştırma belgelenir ve yalnızca yeşil takım commit edilir.
