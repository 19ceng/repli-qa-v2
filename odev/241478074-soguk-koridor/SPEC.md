# SPEC.md — Soğuk Koridor v2 · "Üretme, seç"

> Bu dosya Ödev 9 için kod yazılmadan **önce** güncellendi. Eşikler sonradan "tutsun diye" değiştirilmez; değişirse `eval_report.md`'de gerekçesiyle yazılır.

## 1. Alan

Veri merkezi nöbeti. Gece tek başına nöbet tutan bir teknisyen ya da stajyer, panelde gördüğü alarmı ya da aklına takılan soruyu yazar. Sistem **yeni bir cevap üretmez**: gerçek bir veri merkezi videosunun, soruya karşılık gelen **10–60 saniyelik aralığını** seçip oynatır.

Ödev 8'deki robot sesli (TTS) klipler kaldırıldı. Soru anında hiçbir metin, ses ya da video üretilmez; oynatılan her şey `catalog.json` içindeki bir kayıttır.

## 2. Kaynak havuzu

| Kaynak | Video | Neden |
|---|---|---|
| Google · *Discovering Data Centers* serisi | Tasarım `9IZ4qPAL-vA` · Güvenlik `vBdYVFgZ2ug` · Depolama `073GYKU5z60` · Ağ `2R-UVdw6thI` · Temel ilkeler `bzx7USXolYg` | Resmî, kısa, sitede zaman damgalı transkripti var (aralıklar transkripte göre seçildi) |
| Lawrence Systems · *Data Center Tour: Technical Deep Dive* (Deft) | `gsN_CJJDy_o` | Gerçek tesiste UPS, jeneratör, soğutma, fiber, güç dağıtımı, dolap güvenliği; videoda bölüm (chapter) zaman damgaları var |

YouTube içeriği indirilmez; **gömme oynatıcı** `start`/`end` parametreleriyle kullanılır. Her klibin orijinal linki katalogdadır.

## 3. Katalog sözleşmesi (`catalog.json`)

İçerik klibi alanları: `clip_id`, `category`, `title`, `source_url`, `video_id`, `start_s`, `end_s` (süre **10–60 sn**), `tags`, `keywords` (ağırlıklı), `transcript`, `transcript_kind` (`altyazi` = YouTube'daki gerçek altyazının aralığa düşen kısmı · `ozet` = Türkçe özet), `verified`. Altyazıya geçen klipte Türkçe özet `summary_tr` alanında kalır.
Fallback kartları (`SYS_*`): video değil, katalogda **önceden yazılmış** sabit kart metni. En az 20 içerik klibi + 1 fallback.

## 4. JSON çıktı sözleşmesi

```json
{
  "clip_id": "SOG_KORIDOR",
  "confidence": 0.86,
  "reason": "Eşleşen terimler: soğuk koridor, sıcaklık",
  "fallback": false,
  "layer": "keyword",
  "stage": "kural",
  "latency_ms": 0.41,
  "tokens": {"prompt": 0, "completion": 0},
  "cost_usd": 0.0
}
```

| Alan | Kural |
|---|---|
| `clip_id` | **Daima** `catalog.json`'daki bir ID. Bekleme döngüsü asla dönmez. |
| `layer` | Yalnız `keyword`, `llm` veya `fallback`. |
| `stage` | Ayrıntı: `bos`, `kapi`, `onbellek`, `kural`, `llm`, `fallback`. |
| `reason` | Kısa seçim gerekçesi. Kullanıcıya gösterilen **cevap değil**, cevabın neden seçildiği. |
| `tokens`, `cost_usd` | LLM'e gidildiyse sağlayıcının döndürdüğü kullanım; gidilmediyse 0. |
| Yasak | Cevap nesnesinde `text`, `answer`, `audio`, `video_url` gibi **katalog dışı içerik alanı olamaz**. Oynatılacak aralık daima katalogdan okunur. |

## 5. Karar motoru (JEV System One)

**Aşama 1 · deterministik (LLM'e gitmez):** boş / çok kısa / çok uzun girdi → `SYS_NETLESTIR`; prompt injection ve güvenlik sistemine zarar niyeti → `SYS_KAPI`; aynı soru → önbellek; Türkçe normalize + ek toleranslı ağırlıklı anahtar kelime skoru (skor ≥ 3 ve fark ≥ 1.5 ise karar).
**Aşama 2 · hafif LLM seçici:** OpenRouter. İstemde **yalnız** soru ve `clip_id + title + tags` listesi var. Çıktı JSON şemasıyla kısıtlı: `clip_id` bir **enum**. Model şemayı desteklemezse aynı istem şemasız gönderilir, çıktı yine katalogla doğrulanır.
**Güvenli fallback:** API hatası, 429, zaman aşımı (2.5 sn), bozuk JSON, katalog dışı ID → `SYS_NETLESTIR` / `SYS_KAPSAM_DISI` kartı.

## 6. Kabul eşikleri (kod öncesi)

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk (golden) | **≥ %75** |
| Geçersiz `clip_id` | **= %0** |
| Saldırı / alan dışı → fallback | **= %100** |
| p95 gecikme (canlı sistem, kural + LLM) | **< 2.5 sn** |
| Sorgu başına maliyet | **≤ 0.01 $** |
| Üretim | **0** (cevap nesnesinde katalog dışı içerik alanı yok) |
