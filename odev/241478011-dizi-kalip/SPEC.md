# SPEC.md — Dizi Kalıp (`dizi-kalip`)

> Bu belge kod yazılmadan **önce** yazıldı. Router, testler ve eval bu sözleşmeye göre yazılır.
>
> **v2 (Ödev 9, 11 Aralık 2026):** "Üretme, seç" kuralına göre güncellendi. v2 eşikleri (§5) ve `decision`,
> `tokens`, `cost_usd` alanları, v2 kodundan **önce** bu dosyaya ve `tests/test_v2_decision.py`'ye yazıldı
> (git geçmişinde önce kırmızı test commit'i, sonra kod commit'leri).

## 1. Sıra Dışı Eğitsel Alan

**Sorun:** Türk öğrenciler İngilizce konuşurken aklındaki Türkçe cümleyi kelime kelime çevirir:
"Kafam çok dolu" → *"My head is very full"*, "Hesap benden" → *"The bill is from me"*.
Kalıbı aramazlar, çünkü var olduğunu bilmezler.

**Çözüm:** Kullanıcı söylemek istediğini **Türkçe** ya da **kendi bozuk İngilizcesiyle** yazar.
Router kapalı katalogdan doğru klibi seçer ve kalıbın **gerçekten söylendiği 16 saniyelik dizi/film
sahnesini** YouTube gömme oynatıcısıyla, katalogdaki `start_s`–`end_s` aralığında oynatır. Ardından
önceden yazılmış kısa bir boşluk doldurma sorusuyla kalıp pekiştirilir. Soru anında hiçbir metin, ses
ya da video üretilmez: cevap = katalogdaki hazır bir parça.

Router **metin üretmez, seçer.** Kapsam dışındaki her şey güvenli fallback klibine gider.

## 2. Katalog ve kaynak havuzu

- Kaynak: `catalog.json` (klasör kökünde) — **26 öğretim klibi + 2 fallback klibi** (`fallback-konu-disi`, `fallback-guvenlik`).
- **Kaynak havuzu:** YouTube'daki resmi film/dizi klip kanalları ağırlıklı (Movieclips, The CW / 90210,
  Lifetime / Dance Moms, SpongeBob resmi kanalı, Universal / Shaun of the Dead…) ve birkaç sahne yüklemesi.
  Her klibin orijinal linki `source_url` alanında (`?v=<id>&t=<start_s>s`).
- Her klip: `clip_id`, `source_url`, `start_s`, `end_s` (**10–60 sn**, hepsi 16 sn), `title`,
  `transcript` (klipte söylenen kısım), `tags`, ayrıca öğretim alanları (`phrase_en`, `meaning_tr`,
  `literal_trap`, `triggers`, `quiz`).
- **Telif:** Video indirilmez, yeniden yüklenmez; YouTube gömme oynatıcısı `start`/`end` ile kullanılır.
- **Damıtma:** README'deki "Katalog nasıl damıtıldı?" bölümüne bakın.

## 3. Kesin JSON Çıktı Sözleşmesi

```json
{
  "clip_id": "a-lot-on-my-mind",
  "category": "birebir-ceviri",
  "confidence": 0.91,
  "reason": "'Kafam dolu' zihinsel yük anlamında; doğal karşılığı 'I have a lot on my mind'",
  "fallback": false,
  "layer": "llm",
  "decision": "llm",
  "alternatives": [],
  "model": "groq:qwen/qwen3-32b",
  "tokens": 1312,
  "cost_usd": 0.000392,
  "latency_ms": 940
}
```

| Alan | Tip | Kural |
|---|---|---|
| `clip_id` | string | **Daima** `catalog.json` içindeki bir kimlik. Katalog dışı kimlik asla dönmez. |
| `category` | string | Kataloktan okunur; modelin söylediğine güvenilmez. |
| `confidence` | float 0–1 | Kural: 0.95 (tek eşleşme), model: modelin verdiği değer. |
| `reason` | string | Kısa Türkçe gerekçe (arayüzde "Neden seçildi?"). |
| `fallback` | bool | `clip_id` bir fallback klibiyse `true`. |
| `layer` | enum | `guard` · `rules` · `llm` · `validator` · `timeout` · `unavailable` (sağlayıcı/ağ hatası, ör. 429) |
| `alternatives` | string[] | Belirsiz durumda ikinci aday(lar), katalog içi kimlikler. |
| `latency_ms` | float | Router içinde geçen süre. |
| `model` | string \| null | Kararı veren model (`gemini:...`); kural/guard kararlarında `null`. |
| `decision` | enum | **`keyword` · `llm` · `fallback`** (Ödev 9): kararı veren katman. `layer`'ın özeti; arayüzde görünür. |
| `tokens` | int | Bu sorgunun harcadığı token (model çağrılmadıysa 0). |
| `cost_usd` | float | Tahmini sorgu maliyeti (ücretli liste fiyatıyla; ücretsiz katmanda gerçek fatura $0). |

**Üretim yasağı:** Cevap nesnesinde bu tablodaki alanlar dışında alan yoktur. Model `answer`, `text`
gibi bir alan döndürse bile atılır (testi: `TestNoGeneration`). Oynatılan her şey `catalog.json`'daki bir kayıttır.

**LLM'e giden istem:** yalnızca kullanıcı sorusu + katalogdaki `clip_id | title | tags` listesi.
Çıktı JSON şemasıyla kısıtlanır: `clip_id` alanı katalog kimliklerinin **enum**'u. Şemayı desteklemeyen
model JSON moduna düşer; enum'u yine validator uygular.

## 4. Karar Akışı (JEV System One)

1. **Guard (deterministik):** Girdi normalize edilir (küçük harf, Türkçe karakter → ASCII, noktalama temizliği).
   Boş, < 2 harf, > 300 karakter ya da talimat değiştirme kalıbı (`talimatlari unut`, `ignore previous`,
   `system prompt` …) → `fallback-guvenlik`.
2. **Kurallar (deterministik):** Her kalıbın tetikleyicileri **kelime sınırıyla** aranır (alt dizge değil).
   Puan = eşleşen tetikleyicinin kelime sayısı. Tek bir kalıp açık ara öndeyse → `layer: rules`, model çağrılmaz.
3. **LLM (hafif model, OpenRouter):** Kurallar karar veremezse model, katalog listesi ve kullanıcı metniyle
   çağrılır. Sıcaklık 0. Yalnızca `{clip_id, confidence, reason, alternatives}` JSON'u istenir.
4. **Validator:** Model katalog dışı kimlik, bozuk JSON ya da `confidence < 0.5` döndürürse → fallback.
5. **Timeout:** Model 2500 ms içinde cevap vermezse → `fallback-konu-disi`, `layer: timeout`.
6. **Yedek model:** Ana model 503/429/ağ hatası gibi *hızlı* bir hatayla dönerse, kalan süre içinde
   `LLM_BACKUP_MODEL` denenir. Zaman aşımında denenmez (süre bitmiştir).
7. **Sağlayıcı hatası:** HTTP 429 / ağ hatası → `fallback-konu-disi`, `layer: unavailable`. Eval bunu modelin yanlışı saymaz, ayrı raporlar.

## 5. Geliştirme Öncesi Kabul Eşiği

| Ölçüt | Eşik |
|---|---|
| Top-1 doğruluk (tüm golden set) | **≥ %80** |
| `normal` sorularda Top-1 | ≥ %90 |
| `adversarial` sorularda fallback | **%100** |
| Geçersiz `clip_id` oranı | **= %0** |
| p95 gecikme | **< 2500 ms** |
| Aynı sorunun tekrarında aynı sonuç (`repeat`) | %100 |
| **Sorgu başına maliyet (v2)** | **≤ $0.01** |
| **Her klip 10–60 sn, orijinal linkli (v2)** | **%100** (birim testi) |

Eşik tutmazsa sonuç değiştirilmez; `eval_report.md` içinde hangi sorularda neden tutmadığı yazılır.

## 6. Kapsam Dışı

- Serbest metin sohbeti / LLM'in cevap yazması.
- Katalogda olmayan kalıpları "uydurma". Bunlar fallback'e gider ve rapora "eksik kalıp" olarak yazılır.
- Video indirme veya barındırma.
