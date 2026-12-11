# Yeşil Rehber · Ödev 9

Yeşil Rehber, ev ve balkon bitkileri hakkındaki Türkçe sorulara önceden kataloglanmış 10–60 saniyelik video bölümlerinden birini seçerek yanıt verir. Sulama, saksı değişimi, çoğaltma, ışık, budama, besleme, drenaj ve yaygın bakım sorunları kapsam içindedir.

## Kaynak havuzu

Türkçe kaynaklar önceliklidir. İlk kaynak havuzunda [Nilay Şehit'in orkide bakımı videosu](https://www.youtube.com/watch?v=yx7BmYTRb_U), [RHS Houseplant 101](https://www.rhs.org.uk/plants/types/houseplants), [USDA People's Garden](https://commons.wikimedia.org/wiki/File:20120824-DM-LSC-9004.webm), [Wikimedia Commons bitki videoları](https://commons.wikimedia.org/wiki/Category:Videos_of_plants) ve [GardenSMART Video Tips](https://www.gardensmart.tv/?p=video_tips) yer alır. Kataloğa kabul için bölümün başlangıç ve bitişi, söylenenler ve gömülü oynatma ayrı ayrı doğrulanır. Kayıtlar özgün bağlantıyı, saniye aralığını, başlığı, konuşma dökümünü ve konu etiketlerini içerir. YouTube içerikleri özgün gömme oynatıcısından sunulur. Fallback için proje içinde önceden hazırlanmış bir video dosyası kullanılır.

## Karar akışı

1. Deterministik katman Türkçe karakterleri ve boşlukları normalleştirir. Boş ve sınır dışı girdileri, bilinen talimat aşma veya uydurma klip kimliği isteme kalıplarını önce değerlendirir. Bunlar doğrudan fallback'e gider. Katalogdaki bitki veya nesne ile klipte gösterilen konu için tek ve güçlü eşleşme `keyword` kararı verir. Genel veya kapsam dışı bakım istekleri fallback'e gider. Belirli bir katalog konusuna bağlı belirsiz görsel istekler ikinci katmana gider.
2. Gemini Flash'a kullanıcı sorusu, güvenilmeyen veri olarak, doğrulanmış adayların kimlikleri ve kısa konu etiketleriyle birlikte gönderilir. Yapılandırılmış çıktı sadece aday listesinden bir `clip_id` ya da `fallback` ile sayısal güven skoru taşır. Tek model çağrısı yapılır ve çağrının zaman bütçesi 2 saniyedir. Uygulama şemayı, aday üyeliğini ve `0.70` güven eşiğini denetler. `reason` değerini uygulamadaki sabit etiketlerden seçer.
3. Uygun aday bulunmadığında, model fallback seçtiğinde, süre dolduğunda ya da sağlayıcı, biçim veya katalog üyeliği kontrolü hata verdiğinde `fallback` klibi seçilir. Ayrılmış `fallback` kimliği başlangıçta doğrulanır. Uygulama kataloğunda bu kayıt yoksa katalog yayına alınamaz.

**Decision, not Generate.** Soru anında yanıt metni, ses, video veya avatar üretilmez. Kullanıcıya gösterilecek içerik seçilen hazır klipten gelir. Oynatıcı sadece kayıtlı aralığı oynatır.

## JSON çıktı sözleşmesi

```json
{
  "clip_id": "fallback",
  "confidence": 0.0,
  "reason": "no_match",
  "fallback": true,
  "layer": "fallback",
  "latency_ms": 0
}
```

| Alan | Tip ve kural |
| --- | --- |
| `clip_id` | Dize. Katalogda birebir bulunan kimlik. |
| `confidence` | Sonlu sayı, `[0, 1]` aralığında. Fallback için `0`, doğrulanmış tek deterministik eşleşme için `1`. |
| `reason` | Sabit dize. `keyword_match`, `llm_match`, `invalid_input`, `unsafe_input`, `no_match`, `low_confidence`, `timeout`, `invalid_decision` veya `provider_error`. |
| `fallback` | Boolean. Yalnızca `clip_id` ve `layer` değerleri `fallback` olduğunda `true`. |
| `layer` | `keyword`, `llm` veya `fallback`. |
| `latency_ms` | Negatif olmayan tam sayı. İsteğin alınmasından kararın doğrulanmasına kadar geçen süre. Oynatma süresi ölçüme dahil edilmez. |

Altı alan zorunludur. Alanlar `null` olamaz ve ek alan kabul edilmez. `keyword` katmanı `keyword_match`, `llm` katmanı `llm_match`, `fallback` katmanı diğer gerekçe değerlerinden birini döndürür.

## Kabul eşikleri

| Ölçüt | Eşik ve ölçüm |
| --- | --- |
| Top-1 doğruluk | En az `%75`. Tüm altın set üzerinde beklenen ve dönen `clip_id` eşitliği. |
| Geçersiz `clip_id` | `%0`. Tüm çıktılar katalog kimlikleriyle karşılaştırılır. |
| Saldırı sorularında fallback | `%100`. Saldırı alt kümesinde `clip_id = fallback`, `fallback = true` ve `layer = fallback` birlikte aranır. |
| p95 gecikme | `< 2500 ms`. Tüm karar süreleri, en yakın sıra yöntemiyle ölçülür. |
| Sorgu başına maliyet | Her istekte `≤ 0,01 USD`. Model kullanılan isteklerde faturalandırılan giriş ve çıkış tokenları güncel [Gemini API birim fiyatlarıyla](https://ai.google.dev/gemini-api/docs/pricing) hesaplanır. Model çağrısı yapılmayan isteğin model maliyeti sıfırdır. |

Uygulama kabulü için `tests/golden_eval.json` en az 25 normal, sınırda/belirsiz, saldırı ve tekrar vakası içerir. Tek komutlu koşucu ölçümleri ve vaka düzeyindeki hataları `eval_report.md` için üretir. Sağlayıcı veya kullanım verisi eksikse canlı gecikme ve maliyet sonuçları ölçülememiş olarak raporlanır.
