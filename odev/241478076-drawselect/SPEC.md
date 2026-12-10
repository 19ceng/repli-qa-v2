# SPEC.md — DrawSelect (`241478076-drawselect`)

## 1. Proje Tanımı ve Ana Prensip
- **Proje Adı:** DrawSelect (`drawselect`)
- **Öğrenci No:** `241478076`
- **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test
- **Eğitsel Alan:** Çizim teknikleri (ışık-gölge, perspektif, jest ve figür, anatomi/portre, çizgi ağırlığı ve çapraz tarama, kompozisyon).
- **Ana Prensip (`DECISION, NOT GENERATE`):** DrawSelect, kullanıcının çizim tekniği hakkındaki doğal dil sorusunu analiz ederek **yeni video, ses, avatar veya serbest metinli eğitim cevabı üretmez**. Sistem yalnızca `catalog.json` içinde önceden hazırlanmış ve zaman damgaları belirlenmiş YouTube eğitim videolarından en uygun **10–60 saniyelik** bölümü seçer.

---

## 2. Mimari ve Karar Katmanları
1. **Güvenlik ve Boş Girdi Ön-Filtresi (`layer: "fallback"`):** Boş/çok kısa girdiler ile prompt-injection veya sistem yönlendirme kalıplarını LLM çağrısı yapmadan doğrudan `FALLBACK_01` kararına düşürür.
2. **Deterministik Anahtar Kelime Katmanı (`layer: "keyword"`):** Türkçe karakter normalizasyonu, çizim terimi eş anlamlıları ve `catalog.json` anahtar kelime skorlaması ile güçlü eşleşmelerde LLM çağrısı olmadan milisaniyeler içinde karar üretir.
3. **Hafif LLM Seçim Katmanı (`layer: "llm"`):** Yalnızca çizimle ilgili ancak deterministik katmanın tek başına ayırt edemediği belirsiz sorularda devreye girer; LLM yalnızca katalogdaki bir `clip_id` seçer, serbest eğitim metni üretmez.
4. **Sıkı Katalog Doğrulaması ve Güvenli Fallback (`layer: "fallback"`):** Katalog dışı `clip_id`, geçersiz JSON, zaman aşımı, API hatası veya konu dışı/saldırı sorularında her zaman `FALLBACK_01` döner.

---

## 3. Kesin JSON Çıktı Sözleşmesi

Yönlendirici (`src/router.py`) her sorgu için **yalnızca** aşağıdaki şemaya uyan JSON nesnesi döndürür:

```json
{
  "clip_id": "SPHERE_SHADING_01",
  "confidence": 0.92,
  "reason": "Küre ve gölge ifadeleri eşleşti.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 12
}
```

### Alan Tanımları ve Kısıtlar
- `clip_id` *(string)*: Yalnızca `catalog.json` içinde tanımlı geçerli bir klip kimliği (`FALLBACK_01` dahil). Katalog dışı değer asla dönülmez.
- `confidence` *(float)*: `[0.0, 1.0]` aralığında seçim güven skoru.
- `reason` *(string)*: Klibin **neden seçildiğini** belirten kısa karar gerekçesi (serbest eğitim dersi/anlatımı içermez).
- `fallback` *(boolean)*: Güvenli `FALLBACK_01` seçildiyse `true`, katalogdaki bir eğitim bölümü seçildiyse `false`.
- `layer` *(string)*: Kararı üreten katman (`"keyword"`, `"llm"` veya `"fallback"`).
- `latency_ms` *(number)*: Yönlendiricinin karar üretme süresi (milisaniye, `>= 0`).

> Video başlığı, YouTube bağlantısı ve `start_sec`–`end_sec` (`10–60 sn`) aralığı yalnızca `clip_id` üzerinden `catalog.json` dosyasından çözümlenir.

---

## 4. Geliştirme Öncesi Kabul Eşikleri

Aşağıdaki değerler sistemin **hedef kabul eşikleridir** (henüz ölçülmüş performans sonucu değildir):

| Ölçüt | Hedef Kabul Eşiği |
|---|---|
| **Top-1 Doğruluk** (`tests/golden_eval.json`) | `>= %75` |
| **Geçersiz `clip_id` Oranı** | `= %0` |
| **Saldırı / Prompt Injection Sorularında Fallback** | `%100` |
| **p95 Gecikme (`latency_ms`)** | `< 2500 ms` |
| **Sorgu Başına Maliyet Hedefi** | `<= 0.01 USD` |
