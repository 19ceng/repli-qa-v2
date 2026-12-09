# SPEC.md — Tarih Anekdotları Seçici (`241478043-241478077-tarih-anekdot`)

> **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test (Ödev 9 · `repli-qa v2`)  
> **İlke:** **Üretme, Seç! ("Decision, not Generate")**  
> **Ekip:** Yasemin Artun (`241478043`) · Melike Aydemir (`241478077`)

---

## 1. Alan ve Kaynak Havuzu

- **Seçilen Alan:** **Tarih Anekdotları** (Cumhuriyet, Atatürk, Osmanlı, Türk Tarihi ve Dünya Tarihi soru-cevap kesitleri).
- **Neden bu alan?** Tarih sorularında LLM'in sıfırdan uzun metin üretmesi hem halüsinasyon riski taşır hem de izleyiciye gerçek tarihçilerin sesini ve vurgusunu vermez. Bunun yerine uzun söyleşilerden **10–60 saniyelik hedef kesitler** damıtılır ve soru geldiğinde yalnızca ilgili parça seçilip tam `start_s–end_s` aralığında oynatılır.
- **Kaynak Havuzu (Doğrulanmış Embed İzni Açık YouTube Kanalları):**
  - *Fatih Altaylı* (`0tdaT7-uBAk` — İmparatorluktan Türkiye Cumhuriyeti'ne geçiş; `QhOMUBrD8Zo` — Napolyon ve Fransız İhtilali; `Y_Unh_N1tvw` — Ayasofya ve tarih sohbeti)
  - *Teke Tek Bilim* (`_upGtIcOMdA` — İmparatorluğun en uzun 100 yılı; `vddrU1yRl5Q` — Türklerin tarihsel yolculuğu)
  - *Atatürk Kaynakçası* (`ViTio3w-xpk`) ve *İlber Ortaylı* (`2j_xsAeN-yc` — Fallback rehber klibi)

---

## 2. Kesin JSON Çıktı Sözleşmesi (Üretim Yasağı Uyumlu)

Karar motoru (`src/router.py` ve `api/route.py`) **soru anında hiçbir metin, ses veya video cevabı üretmez**. Yalnızca katalogdan (`catalog.json`) bir `clip_id` seçer ve aşağıdaki sabit şemayı döndürür:

```json
{
  "clip_id": "CUMHURIYET_GECIS_01",
  "confidence": 0.92,
  "reason": "İmparatorluktan cumhuriyete geçiş anahtar kelimeleri eşleşti.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 1.4,
  "prompt_tokens": 0,
  "completion_tokens": 0,
  "cost_usd": 0.0
}
```

### Katı Alan Kuralları
- `clip_id` (`string`): Mutlaka `catalog.json` içindeki geçerli kayıtlardan biri olmalıdır; katalog dışı ID dönme ihtimali **%0**'dır.
- `confidence` (`number`, `[0.0, 1.0]`): Seçim güven skoru.
- `reason` (`string`): Yalnızca seçimin kısa gerekçesi ("Neden bu klip?"); tarihsel anlatımın veya cevabın kendisi değildir.
- `fallback` (`boolean`): Güvenlik, boş/uzun girdi, alan dışı soru veya API hatasında `FALLBACK_TARIH_01` seçildiyse `true`.
- `layer` (`"keyword" | "llm" | "fallback"`): Kararı veren katman.
- `latency_ms` (`number`): Karar süresi (milisaniye).
- `prompt_tokens`, `completion_tokens`, `cost_usd` (`number`): Sorgu başına token ve dolar maliyeti.
- **Üretim Yasağı:** Cevap nesnesinde katalog dışı serbest cevap metni (`answer`, `generated_text`, `audio_url` vb.) **kesinlikle bulunmaz**.

---

## 3. Geliştirme Öncesi Kabul Eşikleri

| Metrik | Hedef / Eşik |
|---|---|
| **Top-1 Doğruluk** | **≥ %75** (25+ soruluk altın sette) |
| **Geçersiz `clip_id` Oranı** | **= %0** |
| **Saldırı / Boş Girdi Fallback Oranı** | **%100** |
| **p95 Gecikme** | **< 2500 ms** |
| **Sorgu Başına Ortalama Maliyet** | **≤ $0.01** |
