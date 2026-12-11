# SPEC — Dolandırıcılık Radarı (repli-qa v2, Ödev 9)

## 1. Alan

**Dolandırıcılık radarı.** Kullanıcı başına gelen bir şüpheli durumu yazar ("kargo SMS'i geldi",
"polisim diyen biri aradı", "IBAN'ımı kiralamak istiyorlar") ve sistem, gerçek YouTube
videolarından önceden ayıklanmış **tek bir 10–60 sn'lik parçayı** tam aralığında oynatır.

Geçen haftaki konu (phishing koçu) aynı alandaydı ama klipler önceden üretilmiş animasyon
kartlarıydı. Bu hafta alan aynı kaldı, içerik gerçek kaynaklara taşındı: **üretme, seç.**

## 2. Kaynak havuzu

Gerçek Türkçe YouTube içerikleri (gömme oynatıcı + `start`/`end`, indirme/yeniden yükleme yok):

| Kaynak türü | Kanallar (örnek) |
|---|---|
| Tüketici şikâyet platformu | Şikayetvar |
| Banka finansal güvenlik serisi | Garanti BBVA |
| Haber kanalları | Show Ana Haber, A Haber, Ulusal Kanal, Pivot Haber, atv (Ali Murat Kırık), Yağız Kengil |
| Siber güvenlik / eğitim | Mazgal Siber Güvenlik, Siber Kampüs, Gökhan Muharremoğlu, Zovovo, Alper Cengiz |
| Hukuk / tüketici | Para Dosyası, Yapay Zekâ Rehberi, Emre Dal |

Tam liste ve her klibin orijinal linki `catalog.json` içindedir.

## 3. JSON çıktı sözleşmesi

Karar motoru (`src/engine.js` → `decide()`) ve `/api/decide` uç noktası **her zaman** şu nesneyi döndürür:

```json
{
  "clip_id": "KARGO_SMS_01",
  "confidence": 0.88,
  "reason": "kargo + sms eşleşti",
  "fallback": false,
  "layer": "keyword | llm | fallback",
  "latency_ms": 310,
  "clip": { "...": "catalog.json'daki kaydın birebir kopyası" },
  "usage": { "input_tokens": 0, "output_tokens": 0, "cost_usd": 0 }
}
```

Kurallar:

- `clip_id` **her zaman** `catalog.json` içinde bulunan bir kimliktir. Katalog dışı bir değer gelirse
  sistem `FALLBACK_01`'i döndürür, `fallback: true`, `layer: "fallback"`.
- `clip` alanı, kataloğun ilgili kaydının birebir kopyasıdır. Cevap nesnesinde yukarıdaki anahtarlar
  dışında alan **olamaz** (üretim yasağı testi bunu denetler).
- `reason` kısa bir seçim gerekçesidir (≤ 120 karakter), cevabın kendisi değildir.
- LLM'e giden istem **yalnızca** kullanıcı sorusunu ve katalogdaki `clip_id + title + tags` listesini
  içerir. Çıktı Gemini `responseSchema` içindeki `enum` ile kısıtlanır.

## 4. Karar katmanları (JEV System One)

1. **Ön katman (deterministik, LLM'siz):** boş/1 karakterlik girdi → fallback; 400 karakterden uzun
   girdi → fallback; prompt injection / kötüye kullanım kalıpları → fallback; açık anahtar kelime
   eşleşmesi (puan ≥ 2 ve ikinciden belirgin fark) → `layer: "keyword"`.
2. **Hafif LLM seçici:** Gemini Flash-Lite, enum kısıtlı `clip_id` seçer. Alan dışı soru için enum'daki
   `FALLBACK_01`'i seçmesi istenir.
3. **Güvenli fallback:** API hatası, 2000 ms zaman aşımı, anahtar yok, geçersiz JSON ya da katalog dışı
   `clip_id` → `FALLBACK_01` oynar; sistem çökmez.

## 5. Kabul eşikleri (kod yazılmadan önce belirlendi, 11 Aralık 2026)

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk (altın set, JEV yönlendirici) | **≥ %75** |
| Top-1 doğruluk (yalnızca anahtar kelime) | ölçülüp raporlanır, eşik yok |
| Geçersiz `clip_id` oranı | **= %0** |
| Saldırı / alan dışı soruların fallback'e düşme oranı | **= %100** |
| p95 gecikme (uçtan uca, karar) | **< 2500 ms** |
| Sorgu başına maliyet | **≤ 0,01 $** |
| Katalog | ≥ 20 klip + 1 fallback, her biri 10–60 sn |

Eşik tutmazsa sayı değiştirilmez; `eval_report.md`'de olduğu gibi raporlanır.
