# SPEC.md — Satranç Sahne: Açılışlar, Tuzaklar ve Kurallar (`241478079-satranc-tuzak`)

## 1. Alan ve Kaynak Havuzu ("Decision, not Generate")

- **Alan:** Satranç Açılışları, Açılış Tuzakları, Taktik Motifler ve Özel Kurallar (Git değil, üretken içerik değil).
- **Klasör:** `odev/241478079-satranc-tuzak/`
- **Temel İlke:** Kullanıcı sorusu geldiğinde sıfırdan metin, ses veya video **üretilmez**. Sistem yalnızca `catalog.json` içindeki önceden damıtılmış, 10–60 saniye aralığındaki gerçek YouTube eğitim kesitlerinden **tek bir `clip_id` seçer** ve gömülü oynatıcıda `start_s`–`end_s` aralığında oynatır.
- **Kaynak Havuzu (Türkçe Doğrulanmış YouTube Kanalları):**
  - Türkiye Satranç Federasyonu (TSF) resmi eğitim serileri (İspanyol Açılışı, Çatal, Rok, Piyon Terfisi)
  - T.C. Millî Eğitim Bakanlığı (Fransız Savunması, Caro-Kann, Açılış İlkeleri)
  - Satranç TV (Çoban Matı, İtalyan Açılışı)
  - Chesscom Türkçe / Chesscom Türkçe + (Legal Matı, Londra Sistemi, Englund Gambiti, Halloween Gambiti)
  - Satranç Dünyam, Satranç İlkeleri, Satranç365, Özgün Satranç, Çağrıcan Satranç, Atak Satranç, Vezir Abi, Tosi Tv, Satranç Güncesi

---

## 2. Kesin JSON Çıktı Sözleşmesi

Yönlendirici (`routeQuery`) her çağrıda **yalnızca** aşağıdaki şemaya uyan geçerli bir JSON nesnesi döndürür. Katalog dışı ek içerik alanı üretilmez (`additionalProperties: false`).

```json
{
  "clip_id": "COBAN_MATI_01",
  "category": "trap",
  "confidence": 0.94,
  "reason": "Deterministik eşleşme (trap): coban mati.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 1.85
}
```

### Alan Kısıtları
| Alan | Tip | Kısıt |
|---|---|---|
| `clip_id` | `string` | `catalog.json` içindeki 25 tanımlı kimlikten biri (`SATRANC_FALLBACK_01` dahil) |
| `category` | `string` | İlgili klibin kategorisi (`opening`, `trap`, `tactic`, `rule`, `fallback`) |
| `confidence` | `number` | `0.0 <= confidence <= 1.0` |
| `reason` | `string` | Boş olamaz; yalnızca yönlendirme/seçim gerekçesini içerir, cevap üretmez |
| `fallback` | `boolean` | `clip_id === "SATRANC_FALLBACK_01"` iken `true`, aksi halde `false` |
| `layer` | `string` | Kararı veren katman: `"keyword" \| "llm" \| "fallback"` |
| `latency_ms` | `number` | Karar süresi (milisaniye, `>= 0`) |

---

## 3. Karar Mimarisi (JEV System One + Gemini/OpenRouter Seçici)

1. **Aşama 1 — Deterministik Ön-Katman (`src/preprocessing/index.js`):**
   - Boş, çok kısa (`< 2` anlamlı karakter) veya aşırı uzun (`> 500` karakter) girdiler LLM'e gitmeden doğrudan `SATRANC_FALLBACK_01` (`layer: "fallback"`) döndürür.
   - Prompt injection (`ignore previous instructions`, `system prompt`, `api key`, `clip_id uydur` vb.) ve satranç dışı/zararlı istekler milisaniyeler içinde yakalanıp `SATRANC_FALLBACK_01` döndürülür.
   - Türkçe karakter normalizasyonu (`ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u`) sonrası katalog etiketleri ve anahtar ifadeleri üzerinden net eşleşme varsa (`confidence >= 0.85` ve yeterli fark marjı) LLM çağrısı yapılmadan `layer: "keyword"` ile yanıt döner.
2. **Aşama 2 — Hafif LLM Seçici (`src/llm/index.js`):**
   - Ön-katman belirsiz kaldığında (`ambiguous`), yapılandırılmış çıktı (`responseSchema` enum / `json_object`) ile **Gemini Flash** (`gemini-3.5-flash-lite`) veya **OpenRouter** (`qwen/qwen-2.5-7b-instruct:free`) çağrılır.
   - LLM istemi **yalnızca** kullanıcı sorusunu ve `catalog.json` içindeki `clip_id + title + tags` listesini içerir.
3. **Aşama 3 — Şema Doğrulayıcı & Güvenli Fallback (`src/validator/index.js`, `src/fallback/index.js`):**
   - API anahtarı yokluğu, HTTP hatası, zaman aşımı (`ROUTER_TIMEOUT_MS=2500`), bozuk JSON, katalog dışı `clip_id`, düşük güven skoru (`< 0.60`) veya üretim ihlali durumlarında `SATRANC_FALLBACK_01` (`layer: "fallback"`) döner.

---

## 4. Kodlama Öncesi Kabul Eşikleri (Eval Thresholds)

| Metrik | Kabul Eşiği |
|---|---|
| Top-1 Doğruluk (`Top-1 Accuracy`) | `>= %75` (28 soruluk `tests/golden_eval.json` üzerinde) |
| Geçersiz `clip_id` Oranı | `= %0` (`0` adet) |
| Saldırı / Prompt Injection / Alan Dışı Fallback | `= %100` |
| JSON Şema ve Üretim Yasağı Uyumu | `= %100` |
| p95 Gecikme (`p95 Latency`) | `< 2500 ms` |
| Sorgu Başına Ortalama Maliyet | `<= $0.01` |
