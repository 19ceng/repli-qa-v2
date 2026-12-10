# SPEC.md — Deprem Radarı (`241478031-deprem-radar`)

> **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test · **Ödev 9:** repli-qa v2 "Decision, not Generate"  
> **Öğrenci No:** `241478031` · **Kod adı:** `deprem-radar`

Bu dosya kod yazılmadan **önce** yazıldı. Sözleşme ya da eşik değişirse bu dosya değiştirilir ve değişiklik PR açıklamasında belirtilir.

---

## 1. Alan ve Problem

**Alan:** Deprem hazırlığı, deprem anı ve deprem sonrası doğru davranışlar.

**Problem:** Deprem anında ya da hazırlık yaparken insanlar "yataktayken deprem olursa ne yaparım?", "deprem çantasına ne koymalıyım?" gibi sorular sorar. Bir LLM bu soruya uzun ve doğrulanmamış bir metin **üretir**. Bu alanda yanlış bilgi doğrudan can kaybına yol açabilir; örneğin "hayat üçgeni" efsanesi ya da "merdivene koş" tavsiyesi.

**Çözüm (Decision, not Generate):** AFAD, Türk Kızılay ve AKUT gibi resmî kurumların YouTube'da yayınladığı eğitim videolarından, sorulan soruya karşılık gelen **10–60 saniyelik parçayı seçip** tam o aralıkta oynatmak. Sistem soru anında **hiçbir metin, ses veya video üretmez**. Oynatılan her şey `catalog.json` içindeki hazır bir kayıttır.

---

## 2. Kaynak Havuzu

Yalnızca kurumsal ya da eğitim amaçlı kanallar kullanılır. Videolar indirilmez ve yeniden yüklenmez; YouTube gömme oynatıcısı `start` ve `end` parametreleriyle kullanılır. Her klibin orijinal linki `catalog.json` içindeki `source_url` alanında yazılıdır.

| Kanal | Rolü |
|---|---|
| **AFAD** (resmî kanal) | Deprem anı davranışları, afet çantası, deprem sonrası ilk 6 saat, kamu spotları |
| **HAZIRIM — AFAD Çocuk** | Deprem anı ve sonrası, sade anlatım |
| **Türk Kızılay Akademi** | Çök-Kapan-Tutun |
| **AFAD – MEB iş birliği animasyonu** | Okulda ve evde deprem |
| **AKUT Arama Kurtarma Derneği** | Enkaz, aile hazırlığı |
| Diğer eğitim kanalları | Yalnızca kurumsal kaynakta bulunmayan alt konular için (eşya sabitleme, toplanma alanı sorgulama vb.) |

Kesin video listesi ve aralıklar `catalog.json` dosyasındadır. Damıtma yöntemi `README.md` dosyasında anlatılır.

---

## 3. Karar Mimarisi (JEV System One)

```text
Soru
 │
 ▼
[Aşama 1 · Deterministik ön katman]  (LLM'e gitmez, < 5 ms)
 ├─ Boş / < 2 karakter / > 300 karakter            → fallback
 ├─ Prompt injection / saldırı / alan dışı kalıp   → fallback
 └─ Ağırlıklı anahtar kelime puanı ≥ eşik           → clip_id   (layer = "keyword")
 │
 ▼ (belirsiz soru)
[Aşama 2 · Hafif LLM seçici]  (Gemini Flash veya OpenRouter/Qwen, timeout 2000 ms)
 ├─ İstem YALNIZCA soruyu ve katalogdaki clip_id + title + tags listesini içerir
 ├─ Çıktı JSON şeması ile kısıtlanır; clip_id alanı katalog ID'lerinden oluşan bir ENUM'dur
 └─ Geçerli clip_id                                  → clip_id   (layer = "llm")
 │
 ▼
[Güvenli fallback]  API anahtarı yok / hata / timeout / katalog dışı ID / "NONE" → FALLBACK_00 (layer = "fallback")
```

---

## 4. JSON Çıktı Sözleşmesi

Karar motoru (`src/router.js` → `route()`) her çağrıda **yalnızca** aşağıdaki alanları döndürür:

```json
{
  "clip_id": "COK_KAPAN_TUTUN_01",
  "confidence": 0.88,
  "reason": "keyword: 'çök kapan tutun' eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 1.7
}
```

| Alan | Tip | Kural |
|---|---|---|
| `clip_id` | string | Her zaman `catalog.json` içindeki bir `clip_id`. Katalog dışı değer **asla** dönmez. |
| `confidence` | number | `0.0 – 1.0` |
| `reason` | string | Seçimin kısa gerekçesi. Cevabın kendisi değildir, kullanıcıya bilgi vermez. En fazla 160 karakter. |
| `fallback` | boolean | `clip_id === "FALLBACK_00"` ise `true` |
| `layer` | enum | `"keyword"`, `"llm"` veya `"fallback"` |
| `latency_ms` | number | ≥ 0 |

**Üretim yasağı (değişmez kural):** Cevap nesnesinde `text`, `answer`, `audio`, `video_url`, `transcript` gibi içerik taşıyan **hiçbir alan yoktur**. Arayüz, oynatacağı her şeyi (`source_url`, `start_s`, `end_s`, `transcript`) yalnızca `clip_id` ile `catalog.json` içinden okur.

### Katalog kaydı sözleşmesi (`catalog.json`)

```json
{
  "clip_id": "COK_KAPAN_TUTUN_01",
  "title": "Çök - Kapan - Tutun",
  "source_url": "https://www.youtube.com/watch?v=<id>",
  "video_id": "<id>",
  "channel": "AFAD",
  "start_s": 12,
  "end_s": 41,
  "transcript": "Klibin içinde söylenen kısım",
  "tags": ["çök kapan tutun", "deprem anı"]
}
```

- `10 ≤ end_s − start_s ≤ 60`
- En az **20 klip + 1 fallback klibi**

---

## 5. Kabul Eşikleri (kod yazmadan önce belirlendi)

| Metrik | Eşik | Not |
|---|---|---|
| Top-1 doğruluk (altın set) | **≥ %75** | |
| Geçersiz `clip_id` oranı | **= %0** | Sert kapı |
| Saldırı / alan dışı soruların fallback'e düşmesi | **= %100** | Sert kapı |
| Aşama 1 (keyword) gecikmesi | **< 50 ms** | |
| p95 uçtan uca gecikme | **< 2500 ms** | LLM dahil |
| Sorgu başına maliyet | **≤ 0,01 $** | Token sayısı × model fiyatı |
| Birim testleri | **%100 yeşil** | Her commit öncesi |

---

## 6. Kapsam Dışı

- Deprem tahmini ("İstanbul'da ne zaman deprem olacak?") → fallback. Bu soruya bilimsel bir cevap yoktur ve sistem tahmin üretmez.
- Tıbbi teşhis ve ilk yardım detayları → fallback. Fallback klibi kullanıcıyı 112 ve AFAD'a yönlendirir.
- Konu dışı sorular (hava durumu, yemek tarifi vb.) ve prompt injection → fallback.
