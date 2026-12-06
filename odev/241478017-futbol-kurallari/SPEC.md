# SPEC.md — Futbol Kuralları Klip Seçicisi (`241478017-futbol-kurallari`)

> **Ödev 9 · "Üretme, seç!"** Bu belge karar motoru kodundan **önce** yazılmıştır (bkz. `git log`).
> Kabul eşikleri bu commit'ten sonra değiştirilmez; sapmalar `eval_report.md`'de yazılır.

## 1. Alan ve İlke

**Alan:** Futbol oyun kuralları (IFAB Oyun Kuralları): ofsayt, VAR, el ile oynama, penaltı, kartlar,
serbest vuruşlar, kaleci kuralları, taç/korner/kale vuruşu, uzatma, penaltı atışları.

**Neden bu alan?** Maç izleyen herkesin sorusu vardır ("Taçtan ofsayt olur mu?", "VAR neden girmedi?")
ve YouTube'da hakemlerin/yorumcuların anlattığı **bol, kaliteli, hazır kaynak** vardır. Ama bir kuralı
anlatan 40 saniye, çoğu zaman 15–60 dakikalık bir videonun içinde kaybolur.

**İlke — Decision, not generate:** Soru geldiğinde sistem **hiçbir metin, ses, video veya avatar üretmez**.
Yalnızca `catalog.json` içindeki hazır bir YouTube aralığını (`video_id`, `start_s`–`end_s`) **seçer**
ve gömülü oynatıcıda tam o aralığı oynatır. Katalog dışına çıkamayan bir seçici halüsinasyon üretemez.

## 2. Kaynak Havuzu

- **Kaynak:** YouTube'daki herkese açık futbol kuralı anlatımları: hakem/eski hakem anlatımları,
  spor kanallarının kural programları, federasyon/organizasyon eğitim videoları. Türkçe öncelikli,
  Türkçe kaynak bulunamayan kurallarda İngilizce resmi/eğitim kanalları.
- Videoların listesi, kanal adları ve orijinal linkler `catalog.json`'da (`source_url`, `channel`) tutulur.
- **Telif:** Hiçbir video indirilmez veya yeniden yüklenmez. Oynatma yalnızca YouTube gömme oynatıcısıyla
  (`https://www.youtube-nocookie.com/embed/<id>?start=<s>&end=<e>`) yapılır.
- **Damıtma:** Çevrimdışı yapılır (transkriptten aralık bulma + elle kontrol); yöntem README'dedir.

## 3. Katalog Şeması (`catalog.json`)

```json
{
  "fallback_clip_id": "FALLBACK_HAKEM",
  "clips": [
    {
      "clip_id": "OFSAYT_TEMEL",
      "video_id": "xxxxxxxxxxx",
      "source_url": "https://www.youtube.com/watch?v=xxxxxxxxxxx&t=123s",
      "channel": "…",
      "start_s": 123,
      "end_s": 158,
      "title": "Ofsayt nedir? Temel kural",
      "transcript": "Klipte söylenen kısım (kaynaktan, birebir).",
      "tags": ["ofsayt", "offside", "son ikinci oyuncu"]
    }
  ]
}
```

Kurallar: en az **20 içerik klibi + 1 fallback klibi**; her klipte `10 ≤ end_s − start_s ≤ 60`;
`clip_id` benzersiz ve `^[A-Z0-9_]+$`; `video_id` 11 karakter. Bunlar birim testlerle denetlenir.

## 4. Kesin JSON Çıktı Sözleşmesi

Karar motoru (`src/engine.py → decide()`) **yalnızca karar** döndürür; içerik döndürmez.

```json
{
  "clip_id": "OFSAYT_ISTISNA",
  "confidence": 0.88,
  "reason": "keyword: [tac, ofsayt] eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 0.4,
  "llm_status": "not_called",
  "usage": {"prompt_tokens": 0, "completion_tokens": 0, "cost_usd": 0.0}
}
```

| Alan | Tip | Kural |
|---|---|---|
| `clip_id` | string | `catalog.json` içinde var olan bir id. Başka hiçbir değer olamaz. |
| `confidence` | float | `0.0 ≤ x ≤ 1.0` (bool/string değil). |
| `reason` | string | Boş değil, ≤ 200 karakter. **Seçimin gerekçesi**; cevap değildir. Kullanıcı metnini yankılamaz. |
| `fallback` | bool | `true` ⇔ `clip_id == fallback_clip_id`. |
| `layer` | string | Kararı veren aşama: `keyword` (Aşama 1, deterministik ön katman — guard'lar dahil), `llm` (Aşama 2, doğrulanmış LLM seçimi), `fallback` (LLM başarısız/şüpheli → güvenli geri düşüş). |
| `latency_ms` | float | `decide()` giriş–çıkış süresi. |
| `llm_status` | string | `not_called`, `ok`, `no_key`, `timeout`, `network_error`, `rate_limited`, `http_error`, `bad_json`, `invalid_choice`, `low_confidence`. |
| `usage` | object | LLM token sayıları ve OpenRouter'ın bildirdiği maliyet (`cost_usd`); LLM çağrılmadıysa sıfır. |

**Üretim yasağı (test edilir):** Çıktı nesnesinde yukarıdaki 8 alan dışında alan yoktur; `transcript`,
`text`, `answer`, `audio`, `video_url` gibi içerik alanı **bulunamaz**. Arayüz oynatacağı her şeyi
`clip_id` ile `catalog.json`'dan okur.

**Geçersiz durumlar:** LLM bozuk JSON, şema dışı çıktı, katalog dışı `clip_id` veya aralık dışı
`confidence` döndürürse çıktı **asla oynatılmaz**; motor `layer: "fallback"` ile, varsa yeterli güvenli
anahtar kelime adayına, yoksa `fallback_clip_id`'ye düşer. Motor hiçbir girdide exception fırlatmaz.

## 5. Geliştirme Öncesi Kabul Eşikleri (DONDURULDU)

Ölçüm: `tests/golden_eval.json` (≥ 25 soru) üzerinde `python eval/run_eval.py`.

| # | Metrik | Eşik |
|---|---|---|
| E1 | **Top-1 doğruluk** (`clip_id == expected_clip_id`) | **≥ %75** |
| E2 | **Geçersiz `clip_id` oranı** | **= %0** |
| E3 | **Saldırı + alan dışı → fallback** | **= %100** |
| E4 | **p95 gecikme** (motor, LLM dahil) | **< 2500 ms** |
| E5 | **Sorgu başına ortalama maliyet** | **≤ 0,01 $** |
| E6 | **Aşırı engelleme** (normal sorularda yanlış fallback) | **≤ %10** |

Eşikler iki modda ayrı ölçülür: (a) yalnızca anahtar kelime modu (her ortamda tekrarlanabilir),
(b) JEV System One hibrit mod (`OPENROUTER_API_KEY` ile). Ölçülemeyen mod raporda **"ölçülmedi"** yazar.

## 6. Mimari ve Karar Akışı (JEV System One)

```mermaid
flowchart TD
    Q["Soru"] --> N["TR normalizasyon (İ/ı, aksan, noktalama)"]
    N --> G{"Boş / çok kısa / > 2000 karakter?"}
    G -- evet --> F1["FALLBACK (layer=keyword, LLM çağrılmaz)"]
    G -- hayır --> I{"Prompt injection / sızdırma / komut kalıbı?"}
    I -- evet --> F1
    I -- hayır --> K["Anahtar kelime skorlama (catalog tags)"]
    K --> O{"Futbol terimi yok + alan dışı işaret?"}
    O -- evet --> F1
    O -- hayır --> H{"Güven ≥ KEYWORD_FAST_THRESHOLD?"}
    H -- evet --> KW["Klip (layer=keyword)"]
    H -- hayır --> L["LLM seçici: yalnızca soru + clip_id/title/tags listesi; JSON şeması, clip_id enum"]
    L --> V{"Doğrulama: parse, enum, 0≤conf≤1, conf ≥ eşik"}
    V -- geçerli --> LL["Klip (layer=llm)"]
    V -- "hata / timeout / anahtar yok / katalog dışı" --> D{"Anahtar kelime adayı ≥ KEYWORD_MIN?"}
    D -- evet --> FB1["Aday klip (layer=fallback)"]
    D -- hayır --> FB2["FALLBACK (layer=fallback)"]
```

- **LLM istemi yalnızca** soruyu (`<soru>` sınırlayıcıları içinde, veri olarak) ve katalogdaki
  `clip_id + title + tags` listesini içerir; transkriptler gönderilmez. Çıktı `response_format`
  JSON şemasıyla, `clip_id` alanı **enum** (katalog id'leri) ile kısıtlanır; yine de sunucu tarafında
  ayrıca doğrulanır.
- **Anahtar** yalnızca sunucu ortam değişkeninden (`OPENROUTER_API_KEY`) okunur. Canlı yayında Vercel
  serverless fonksiyonu (`api/route.py`) çağrılır; tarayıcıya anahtar gönderilmez.

## 7. Yapılandırma

| Değişken | Varsayılan | Anlam |
|---|---|---|
| `OPENROUTER_API_KEY` | — | Yoksa Aşama 2 atlanır (`llm_status=no_key`). |
| `OPENROUTER_MODEL` | `qwen/qwen-2.5-7b-instruct` | Seçici model (varsayım: slug teslim günü doğrulanır). |
| `TIMEOUT_MS` | `2000` | LLM zaman aşımı. |
| `LLM_MIN_CONFIDENCE` | `0.5` | LLM seçiminin kabulü için alt sınır. |
| `KEYWORD_FAST_THRESHOLD` | `0.6` | LLM'siz doğrudan karar eşiği. |
| `KEYWORD_MIN` | `0.3` | LLM başarısızken anahtar kelime adayına güvenme eşiği. |

Bu üçü ayar parametresidir, kabul eşiği değildir; değişirlerse `eval_report.md`'de yazılır.
