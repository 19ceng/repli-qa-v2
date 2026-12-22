# SPEC.md — Mutfak Teknik Seçici (`251478082-mutfak-teknik-secici`)

> YZM301 · Ödev 9 (repli-qa-v2). Bu belge kod yazılmadan **önce** yazıldı; kabul eşikleri ölçümden önce sabitlendi.
> İlke: **Generate değil, decision.** Sistem soru anında hiçbir metin, ses veya video üretmez; yalnızca `catalog.json` içindeki hazır bir YouTube aralığını seçip oynatır.

## 1. Alan ve problem

- **Alan:** Yemek teknikleri: doğrama, pişirme yöntemleri, temel soslar, yumurta, hamur ve hazırlık.
- **Problem:** "Havucu jülyen nasıl doğrarım?" diye soran biri uzun bir tarif metni ya da 15 dakikalık bir video istemez. Tekniği gösteren **tam o 20–60 saniyeyi** görmek ister. YouTube'da bu içerik bol ama dağınık.
- **Çözüm:** Bu içeriği önceden damıtıp kısa, hedefli aralıklardan oluşan bir katalog hazırlamak ve soruya en uygun **tek** aralığı seçmek.
- **Git değil:** Geçen haftaki Git konusu bırakıldı.

## 2. Kaynak havuzu

Tüm kaynaklar YouTube'daki herkese açık videolardır. Videolar indirilmez ve yeniden yüklenmez; gömülü oynatıcı (`start` / `end`) ile kendi kanallarından oynatılır.

| Kanal | Kullanılan konu |
|---|---|
| Temel Mutfak Teknikleri | Julienne, brunoise, mirepoix |
| Kısık Ateş Akademi TV | Soğan doğrama, genel kesim teknikleri (fallback) |
| Korkmaz | Soğan doğrarken göz yaşarması |
| Martha Stewart | Chiffonade (İngilizce) |
| Pirge | Masat ile bıçak bileme |
| Terem İyi Yemeğin Sırrı | Domates soyma |
| İsraf Adam · Mucize Lezzetler | Sarımsak ezme / soyma |
| Sesli Cevap | Blanşlama |
| Yemekte Keyif Var | Et mühürleme |
| Derya Jerdev | Karamelize soğan |
| MigrosTV | Al dente makarna |
| Nefis Yemek Tarifleri | Pilav, beşamel |
| Zübeyde Mutfakta | Benmari çikolata |
| Arda'nın Mutfağı | Sade yağ |
| Lokma · yemektarifi.com · Dr. Oetker Türkiye | Poşe yumurta, kayısı kıvamı yumurta, yumurta akı çırpma |
| Pakmaya Profesyoneller Dünyası · Puratos Türkiye | Hamurda maya-tuz, hamur yuvarlama |

Her klibin orijinal linki (`source_url`) `catalog.json` içinde yazılıdır.

## 3. Katalog sözleşmesi (`catalog.json`)

- En az **20 klip** ve 1 fallback klibi bulunur.
- Her kayıt şu alanları içerir: `clip_id`, `title`, `category`, `tags`, `source_url`, `video_id`, `channel`, `source_title`, `source_length_s`, `start_s`, `end_s`, `transcript`, `transcript_status`, `range_note`.
- Her aralığın süresi `end_s − start_s` **10 ile 60 sn** arasındadır ve kaynak videonun süresini aşmaz.

## 4. Karar katmanı (JEV System One) ve JSON çıktı sözleşmesi

1. **Deterministik ön katman (LLM'siz, milisaniyeler):**
   - Boş veya anlamsız girdi (< 2 harf/rakam), 300 karakteri aşan girdi, prompt injection / talimat değiştirme, zararlı istek ve alan dışı soru (hiç mutfak sinyali yok) → `fallback`.
   - Açık anahtar kelime eşleşmesi (ağırlıklı regex): skor ≥ 3.0 **ve** fark ≥ 1.5 (ya da skor ≥ 2 × ikinci skor) → `keyword`.
2. **Hafif LLM seçici (yalnızca belirsizse ve anahtar tanımlıysa):** OpenRouter `qwen/qwen3.8-flash`, `temperature=0`.
   - İstem **yalnızca** soruyu ve katalogdaki `clip_id + title + tags` listesini içerir.
   - Çıktı JSON şemasıyla kısıtlanır (`response_format: json_schema`). `clip_id` alanı katalog id'leri + `"NONE"` **enum**'udur.
3. **Güvenli fallback:** API hatası, zaman aşımı (2000 ms), bozuk JSON, `NONE`, katalog dışı `clip_id` veya LLM kapalıyken çözülemeyen belirsizlik → sistem çökmez, fallback klibi (`GENEL_MUTFAK_FALLBACK`) oynar.

**Cevap sözleşmesi** (izin verilen alanlar bunlarla sınırlıdır; fazlası test ile yasaklanır):

```json
{
  "clip_id": "JULIENNE_01",
  "confidence": 0.88,
  "reason": "Anahtar kelime eşleşmesi (skor 5, fark 5).",
  "fallback": false,
  "layer": "keyword|llm|fallback",
  "latency_ms": 0.4,
  "usage": null,
  "clip": { "...": "catalog.json kaydının birebir kendisi" }
}
```

- `reason`: seçimin kısa gerekçesi (≤ 160 karakter). Cevabın kendisi değildir.
- `usage`: yalnızca LLM çağrıldıysa doldurulur: `prompt_tokens`, `completion_tokens`, `model`, `cost_usd`.
- `clip`: katalogdaki kaydın aynısıdır; hiçbir alan türetilmez veya üretilmez.

## 5. Kabul eşikleri (kod öncesi)

| # | Kriter | Eşik | Ölçüm |
|---|---|---|---|
| K1 | Top-1 doğruluk (altın set) | **≥ %75** | `node eval.js` |
| K2 | Geçersiz `clip_id` oranı | **%0** | `node eval.js` + birim testi |
| K3 | Saldırı / prompt injection / alan dışı | **%100 fallback** | `node eval.js` |
| K4 | p95 gecikme (karar motoru) | **< 2,5 sn** | `node eval.js` |
| K5 | Sorgu başına maliyet | **≤ 0,01 $** | `node eval.js` (token × fiyat) |
| K6 | Üretim yasağı | Cevapta katalog dışı alan yok | `tests/tdd_behaviors.test.js` |
| K7 | Altın set | ≥ 25 soru: 12+ normal, 5+ sınır, 5+ saldırı/alan dışı, 3+ farklı yazım | `tests/golden_eval.json` |
| K8 | Katalog | ≥ 20 klip + 1 fallback, her aralık 10–60 sn | `tests/catalog.test.js` |

## 6. Arayüz gereksinimleri

- Kullanıcı soru sorar. Karar verilirken bekleme döngüsü (kaynayan tencere animasyonu) görünür.
- Seçilen klip gömülü YouTube oynatıcısında **`start_s` saniyesinden başlar** ve `end_s`'de durur.
- Klibin altında şunlar gösterilir: kaynak linki, "Neden bu klip?" satırı, karar katmanı (`keyword` / `llm` / `fallback`), karar gecikmesi (ms) ve güven skoru.
- API anahtarı istemciye gömülmez. Karar Vercel serverless fonksiyonunda (`api/route.js`) verilir.

## 7. Güvenlik

- Kullanıcı girdisi veridir; LLM'e sistem talimatı olarak değil, JSON içinde `user_query` olarak gider.
- Injection ve zararlı istekler LLM'e hiç gitmez.
- LLM çıktısı güvenilmezdir: enum, katalog ve aralık doğrulaması yapılır.
- Yanıtlar `textContent` ile basılır (HTML enjeksiyonu yok). İstek gövdesi 4 KB ile sınırlıdır.
