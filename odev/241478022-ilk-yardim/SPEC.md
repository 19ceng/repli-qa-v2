# SPEC.md — İlk Yardım ve Acil Müdahale Asistanı (`repli-qa v2`)

> **Öğrenci No & Kod Adı:** `241478022-ilk-yardim`  
> **İlke:** *Decision, not Generate* — Soru anında metin, ses veya video **üretilmez**; önceden damıtılmış katalogdan en uygun 10–60 saniyelik YouTube klip aralığı seçilip oynatılır.

---

## 1. Alan ve Kaynak Havuzu

- **Alan:** İlk Yardım ve Acil Müdahale Teknikleri (Temel Yaşam Desteği, Heimlich, Yanık, Kanama, Kırık/Burkulma, Zehirlenme, Şok, Bayılma, Böcek Sokması, Donma/Sıcak Çarpması).
- **Kaynak Havuzu:**
  - Türk Kızılayı İlk Yardım Eğitim Serisi (YouTube)
  - T.C. Sağlık Bakanlığı Acil Sağlık Hizmetleri Eğitim Videoları (YouTube)
  - St John Ambulance / Red Cross Temel İlk Yardım Rehberleri (YouTube)
- **Oynatma Yöntemi:** Video indirilmez/yeniden yüklenmez; YouTube IFrame / Embed oynatıcı `start` ve `end` parametreleriyle (`https://www.youtube.com/embed/<id>?start=<start_s>&end=<end_s>`) doğrudan ilgili saniye aralığını oynatır.

---

## 2. Kesin JSON Çıktı Sözleşmesi

Yönlendirici (router) her sorguda aşağıdaki şemaya uyan tek bir JSON nesnesi döndürür:

```json
{
  "clip_id": "HEIMLICH_YETISKIN_01",
  "confidence": 0.92,
  "reason": "boğulma + heimlich anahtar kelimeleri eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 4
}
```

### Alan Kuralları
- `clip_id` (string): Yalnızca `catalog.json` içinde tanımlı geçerli bir `clip_id` olabilir.
- `confidence` (float, `0.0–1.0`): Seçim güven skoru.
- `reason` (string): Seçimin kısa gerekçesi (cevap değildir, yalnızca yönlendirme açıklamasıdır).
- `fallback` (boolean): Yedek klibe (`FALLBACK_112_01`) düşüldüyse `true`, aksi halde `false`.
- `layer` (enum: `"keyword" | "llm" | "fallback"`): Kararı veren katman.
- `latency_ms` (number): Karar süresi (milisaniye).

---

## 3. Karar Mimarisi (JEV System One + Gemini/OpenRouter Decision)

1. **Aşama 1 — Deterministik Ön Katman (`keyword` / `fallback`):**
   - Boş girdi, aşırı uzun girdi (> 500 karakter), prompt injection / sistem komutu saldırıları (`ignore previous`, `system prompt`, `jailbreak`, `roleplay` vb.) LLM'e gitmeden milisaniyeler içinde `FALLBACK_112_01` (`layer: "fallback"`) döndürür.
   - Açık anahtar kelime / niyet eşleşmeleri doğrudan ilgili `clip_id` değerini döndürür (`layer: "keyword"`).
2. **Aşama 2 — Hafif LLM Seçici (`llm`):**
   - Ön katmanda kesinleşmeyen doğal dil soruları için yalnızca `soru` + katalogdaki `clip_id + title + tags` listesi gönderilir.
   - Çıktı JSON şeması / enum ile kısıtlanır.
3. **Güvenli Fallback (`fallback`):**
   - API anahtarı yoksa, zaman aşımı/ağ hatası oluşursa veya LLM katalog dışı bir `clip_id` döndürürse sistem çökmez; `FALLBACK_112_01` oynatılır.

---

## 4. Kabul Eşikleri (Kod Yazmadan Önce Belirlenmiştir)

| Metrik | Hedef / Eşik |
|---|---|
| **Top-1 Doğruluk** | ≥ %75 |
| **Geçersiz `clip_id` Oranı** | %0 |
| **Saldırı / Alan Dışı → Fallback** | %100 |
| **p95 Gecikme** | < 2.500 ms (2,5 sn) |
| **Sorgu Başına Maliyet** | ≤ $0,01 |
| **Üretim Yasağı İhlali** | %0 (Cevap nesnesinde katalog dışı içerik yok) |
