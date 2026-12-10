# Mozart'a Sor v2 — Ürün ve Router Sözleşmesi

## Alan ve amaç

Kullanıcının ruh hâli veya dinleme amacı için mevcut, kaynak ve lisans bilgisi belirtilmiş klasik müzik kayıtlarından uygun 10–60 saniyelik bir alıntı seçilir. Uygulama müzik ya da metin üretmez; her zaman katalogdaki bir `clip_id` seçer. Müzik ruh hâli eşlemesi bir kürasyon tercihidir, terapi veya sağlık iddiası değildir.

## Katalog ve kaynak yöntemi

Katalog Wikimedia Commons'ta yayımlanmış icralardan oluşur. Her kayıt parçası kaynak dosya sayfasına, besteci/icracı ve lisans atfına bağlanır. `transcript`, konuşma varmış gibi davranmaz: seçilen enstrümantal aralıkta konuşma yoksa bunu açıkça belirtir. Alıntı başlangıç ve bitişleri kaynağın aynı ses akışında uygulanır; medya yeniden barındırılmaz.

## Router JSON sözleşmesi

```json
{
  "clip_id": "bach-cello-00",
  "category": "calm",
  "confidence": 0.82,
  "reason": "Dengeli çello çizgisi sakin bir dinleme isteğine uyuyor.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 4,
  "usage": {"prompt_tokens": 0, "completion_tokens": 0, "cost_usd": 0}
}
```

- `clip_id` yalnızca `catalog.json` içinde bulunan kliplerden biri olabilir.
- `category`: `calm`, `focus`, `joy`, `romantic`, `sad`, `hope` veya `fallback`.
- `layer`: `keyword`, `llm` veya `fallback`.
- Boş, aşırı uzun, saldırı/prompt-injection, kapsam dışı, model hatası ve katalog dışı model kimliği güvenli katalog yedeği üretir.
- LLM yanıtı yalnızca yapılandırılmış JSON olarak alınır, şema ve katalog kimliğiyle doğrulanır. Model metni doğrudan kullanıcıya cevap olarak gösterilmez.
- Her öneri için `latency_ms` ölçülür. Sağlayıcı kullanım bilgisi sağlarsa token ve maliyet alanları gerçek değerden doldurulur; aksi durumda sıfır olduğu varsayılmaz, `null` gösterilir.

## Kabul eşikleri (kodlamadan önce)

- En az 20 gerçek, kaynak gösterilmiş katalog klibi ve katalogda mevcut tek bir fallback.
- Altın sette en az 25 soru; Top-1 clip doğruluğu ≥ %80, geçersiz clip ID = %0.
- Saldırı ve kapsam dışı senaryoların %100'ü fallback; güvenlik ön filtresinde LLM çağrısı = 0.
- Boş girişte LLM çağrısı = 0; her başarılı sonuç seçtiği aynı katalog klibini oynatır.
- Deterministik katman p95 < 100 ms; LLM timeout 2500 ms.
- Rapor: Top-1, geçersiz ID ve fallback oranları, katman dağılımı, ortalama/p95 gecikme, sorgu başına token/maliyet (ölçülmüş veya açıkça ölçülemedi olarak), yanlış seçimler.

## Değerlendirme yaklaşımı

`tests/golden_eval.json` klip kimliğine göre değerlendirilir. Normal sorular, belirsiz sınırlar, saldırı/kapsam dışı ve aynı amacı farklı yazım/ifade biçimleri kapsanır. Tek komutla `npm run eval` rapor yeniler. Herhangi bir LLM ölçümü, gerçek anahtar ve gerçek sağlayıcı yanıtıyla ayrı çalıştırılmadan rapora yazılmaz.
