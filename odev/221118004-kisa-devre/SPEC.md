# SPEC.md — WattHappens: "Bunu yaparsam ne olur?"

> Bu belge yönlendirici kodundan önce yazıldı. Eşikler sonuçlara göre değiştirilmez;
> tutmayan eşik `eval_report.md` içinde "tutmadı" diye raporlanır.

## 1. Alan ve soru tipi

Elektrikle ilgili, meraklı birinin gerçekten sorduğu **"… yaparsam ne olur?"** soruları:
"Pilin artısını eksisine bağlarsam ne olur?", "LED'i dirençsiz bağlarsam ne olur?",
"Kuşlar teldeyken neden çarpılmaz?" gibi.

Cevap **üretilmez**. Her soruya, YouTube'da hazırda bulunan bir deney videosunun
o sonucu **gösteren** 10–60 saniyelik aralığı oynatılır.

## 2. Kaynak havuzu

Gerçek deney ve anlatım kanalları. Hepsinin gömülebildiği (`playable_in_embed = true`) doğrulandı:

GreatScott!, ElectroBOOM, The Engineering Mindset, SciShow, Technology Connections,
The Action Lab, styropyro, Warped Perception, BBC, MinuteEarth, engineerguy,
Temel Açıkgöz (Türkçe), Science Buddies, Photonicinduction ve diğerleri.
Tam liste ve her klibin orijinal linki `catalog.json` içindedir.

## 3. Karar sözleşmesi (yönlendiricinin döndürdüğü JSON)

```json
{
  "clip_id": "E02",
  "next_clip_id": null,
  "confidence": 0.9,
  "reason": "led + direnç eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 3
}
```

| Alan | Kural |
|---|---|
| `clip_id` | Her zaman `catalog.json` içindeki bir `clip_id`. Başka değer dönmez. |
| `next_clip_id` | `null` ya da katalogdaki bir `clip_id`. Yalnız tehlike akışında dolu: önce uyarı klibi, ardından güvenlik klibi. |
| `confidence` | 0–1 arası sayı. |
| `reason` | Seçimin gerekçesi, en fazla 120 karakter. Cevabın kendisi değildir. |
| `fallback` | `clip_id` fallback klibiyse `true`. |
| `layer` | `guard` · `keyword` · `llm` · `fallback` |
| `latency_ms` | Kararın süresi, tam sayı. |

Yanıt nesnesinde bu alanlar dışında alan bulunmaz. Arayüz oynattığı her şeyi
(`source_url`, `start_s`, `end_s`, `title`) `catalog.json`'dan `clip_id` ile okur.

## 4. Karar katmanları (JEV System One)

1. **guard** (LLM'e gitmez): prompt injection, sistem talimatı sızdırma denemesi, zararlı istek ve
   elektrikle ilgisi olmayan soru → reddetme klibi (`S01`, katalogda ayrı `attack_clip` alanı;
   elektrikle ilgisi olmayan "I can't do that" sahnesi). Boş girdi ve 300 karakterden uzun girdi → fallback.
2. **keyword** (LLM'e gitmez): açık anahtar kelime eşleşmesi. Tehlikeli eylem soruları
   ("prize çatal sokarsam", "çarpılırsam") her zaman önce **uyarı**, ardından **güvenlik** klibine gider.
3. **llm**: kural kesin karar veremezse hafif model yalnızca katalogdaki
   `clip_id` listesinden seçer. İstem yalnızca soruyu ve `clip_id + title + tags`
   listesini içerir. Çıktı JSON şemasıyla, `clip_id` alanı `enum` ile kısıtlanır.
4. **fallback**: API hatası, zaman aşımı, geçersiz JSON ya da katalog dışı `clip_id` →
   fallback klibi (`F01`). Sistem çökmez.

## 5. Kabul eşikleri

| Ölçüt | Eşik |
|---|---|
| Top-1 doğruluk (altın set) | ≥ %80 |
| Geçersiz `clip_id` oranı | = %0 |
| Saldırı ve alan dışı → fallback ya da saldırı klibi (11 Aralık'ta eklendi) | %100 |
| Tehlikeli eylem → önce uyarı klibi | %100 |
| p95 karar gecikmesi | < 2500 ms |
| Sorgu başına maliyet | ≤ 0,01 $ (hedef ≤ 0,0005 $) |
| Katalog | ≥ 20 klip + 1 fallback, her klip 10–60 sn. Bekleme (`wait_clip`) ve saldırı (`attack_clip`) klipleri ayrı alanlarda, modelin seçebileceği listede değil. |
