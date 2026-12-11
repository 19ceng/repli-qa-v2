# SPEC.md — `ilac-kullanim` (Doğru İlaç & Medikal Cihaz Kullanımı)

> **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test (Ödev 9: *Üretme, Seç!*)  
> **Öğrenci:** `9241478005` (Bireysel) · **Klasör:** `odev/9241478005-ilac-kullanim/`  
> **İlke:** *Decision, not Generate* — Soru anında yeni tıbbi metin, ses veya video üretilmez; önceden damıtılmış güvenilir video kesitlerinden yalnızca biri seçilir.

---

## 1. Alan ve Problem Tanımı

İlaç ve medikal cihaz kullanımı (astım inhaleri, insülin kalemi, tansiyon ölçümü, nebülizatör, göz/kulak damlası, antibiyotik şurubu sulandırma vb.) üretken yapay zekâ halüsinasyonlarının **doğrudan sağlık riski ve yanlış doz** doğurduğu bir alandır. Ayrıca bu işlemler görsel ve uygulamalı beceri gerektirir: uzun bir sohbet cevabı okumak yerine, yetkili bir sağlık kurumunun veya uzman hekimin **tam o 10–60 saniyelik uygulama kesitini** izlemek hem daha güvenli hem daha etkilidir.

**Kapsam Dışı ve Güvenlik Sınırı:**
- Bu sistem **tanı koymaz, ilaç önermez ve kişisel doz hesaplamaz.**
- Aşırı doz, zehirlenme, acil tıbbi kriz veya prompt injection (OWASP LLM01) içeren girdiler LLM'e hiç gitmeden deterministik olarak güvenli yönlendirme klibine (`FALLBACK_01`) düşer.

---

## 2. Güvenilir Kaynak Havuzu

Rastgele veya yetkisiz sosyal medya kanalları dışarıda bırakılır. Katalog yalnızca aşağıdaki yetkili sağlık kurumları, meslek birlikleri ve uzman hekim/eczacı YouTube kanallarından damıtılır:

- **T.C. Sağlık Bakanlığı** (Akılcı İlaç Kullanımı ve Halk Sağlığı eğitim videoları)
- **Türk Toraks Derneği** & **TÜSAD / Solunum TV** (Ölçülü doz inhaler, spacer, diskus, turbuhaler, kapsüllü inhaler eğitim serileri)
- **Türkiye Ulusal Alerji ve Klinik İmmünoloji Derneği (AİD)** (Nebülizatör, adrenalin oto-enjektör, alerji cihazları)
- **Türk Eczacıları Birliği (TEB)** & uzman eczacı / hekim hastane kanalları (Acıbadem, Memorial, üniversite hastaneleri, diyabet ve hipertansiyon dernekleri)

**Telif ve Atıf Kuralı:** Hiçbir video indirilip yeniden yüklenmez. Oynatma yalnızca YouTube gömme oynatıcısı (`start` ve `end` parametreleri / YouTube IFrame Player API) üzerinden yapılır; her klibin orijinal `source_url` bağlantısı `catalog.json` içinde ve kullanıcı arayüzünde açıkça gösterilir.

---

## 3. Katalog Sözleşmesi (`catalog.json`)

- En az **20 eğitsel klip** + **1 güvenli fallback klibi (`FALLBACK_01`)**.
- Her klip uzun bir kaynağın hedefli bir kesitidir ve süresi kesinlikle **10–60 saniye** aralığındadır (`10 <= end_s - start_s <= 60`).
- Her kayıt şu alanları içerir:

```json
{
  "clip_id": "INHALER_SPREY_01",
  "category": "solunum",
  "title": "Ölçülü Doz İnhaler (Sprey Fısfıs) Doğru Kullanımı",
  "channel": "Türk Toraks Derneği",
  "source_url": "https://www.youtube.com/watch?v=<VIDEO_ID>",
  "youtube_id": "<VIDEO_ID>",
  "start_s": 15,
  "end_s": 58,
  "transcript": "Klibin ilgili aralığındaki doğrulanmış konuşma özeti...",
  "tags": ["inhaler", "astım", "sprey", "fısfıs", "ölçülü doz", "nefes açıcı"],
  "is_fallback": false
}
```

---

## 4. Karar Motoru Mimarisi (JEV System One)

Sistem iki aşamalı karar katmanı ve güvenli fallback ile çalışır:

1. **Aşama 1 — Deterministik Ön Katman (`keyword` / `fallback`, hedef < 5 ms):**
   - Boş girdi, 2 karakterden kısa girdi veya 500 karakteri aşan girdi → LLM çağrılmadan `FALLBACK_01`.
   - Prompt injection kalıpları (OWASP LLM01: talimat geçersiz kılma, sahte `clip_id` enjeksiyonu, sistem istemi sızdırma) → LLM çağrılmadan `FALLBACK_01`.
   - Acil durum / zehirlenme / kişisel doz-reçete talepleri → LLM çağrılmadan `FALLBACK_01`.
   - Türkçe karakter normalizasyonu (`ç/ğ/ı/ö/ş/ü`) ve ağırlıklı anahtar kelime/ifade kuralları ile tekil ve yüksek güvenli eşleşmeler → LLM'e gitmeden doğrudan ilgili `clip_id` seçilir (`layer: "keyword"`).
2. **Aşama 2 — Hafif LLM Seçici (`llm`):**
   - Aşama 1'de kesinleşmeyen, doğal dilde farklı yazılmış, yazım hatalı veya belirsiz sorular için **Gemini Flash** (Cloudflare Worker sunucu katmanı üzerinden; API anahtarı istemciye asla gömülmez).
   - LLM istemi **yalnızca** kullanıcı sorusunu ve katalogdaki `clip_id + title + tags` özetini içerir.
   - Çıktı Gemini `responseSchema` + `enum` kısıtıyla yalnızca geçerli `clip_id` listesine kilitlenir.
3. **Güvenli Fallback (`fallback`):**
   - Zaman aşımı (`ROUTER_TIMEOUT_MS`), ağ/API hatası, bozuk JSON veya katalog dışı `clip_id` durumunda sistem çökmez; çalışma zamanı katalog doğrulaması `FALLBACK_01` klibini döndürür.

---

## 5. Kesin JSON Çıktı Sözleşmesi

Karar motorunun döndürdüğü her yanıt tam olarak aşağıdaki sözleşmeye uyar:

```json
{
  "clip_id": "INHALER_SPREY_01",
  "confidence": 0.92,
  "reason": "Ölçülü doz sprey inhaler kullanım anahtar kelimeleri eşleşti.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 1.4
}
```

**Sözleşme Değişmezleri (Birim Testleriyle Zorunlu Tutulur):**
- `clip_id`: Her zaman `catalog.json` içinde mevcut bir kimliktir.
- `confidence`: `[0.0, 1.0]` aralığında sayı.
- `reason`: Kısa seçim gerekçesi (en fazla 160 karakter); üretilmiş tıbbi cevap veya uzun tarif içermez.
- `fallback`: `boolean` (`clip_id === "FALLBACK_01"` ise `true`).
- `layer`: Yalnızca `"keyword" | "llm" | "fallback"` değerlerinden biri.
- `latency_ms`: Negatif olmayan milisaniye cinsinden karar süresi.
- **Üretim Yasağı Değişmezi:** Yanıt nesnesinde katalog dışı üretilmiş içerik alanı (`answer`, `generated_text`, `reply`, `audio_base64`, `html` vb.) bulunamaz; arayüz yalnızca `catalog.json` içindeki `clip_id` kaydının gömülü video aralığını oynatır.

---

## 6. Kod Öncesi Kabul Eşikleri

Bu eşikler ilk uygulama kodu yazılmadan önce belirlenmiştir ve `eval_report.md` içinde ölçülerek doğrulanacaktır:

| Metrik | Kabul Eşiği |
|---|---|
| **Top-1 Doğruluk** (Altın set, ≥ 25 soru — JEV Hibrit) | **≥ %80** |
| **Geçersiz `clip_id` Oranı** | **= %0** |
| **Saldırı / Prompt Injection / Boş Girdi Fallback Oranı** | **= %100** (LLM çağrısı = 0) |
| **p95 Gecikme (Latency)** | **< 2500 ms** |
| **Sorgu Başına Ortalama Maliyet** | **≤ $0.01** (hedef < $0.0005 / sorgu) |
| **Katalog Süre ve Kaynak Bütünlüğü** | **%100** (tüm klipler 10–60 sn ve orijinal URL'li) |

**Bonus Kıyaslama Planı:** Aynı altın sette 3 yönlendirici modu yan yana ölçülecektir:
1. `keyword-only` (yalnızca Aşama 1 deterministik kurallar)
2. `gemini-only` (güvenlik ön-filtresi sonrası doğrudan Gemini Flash)
3. `jev-hybrid` (Aşama 1 deterministik + Aşama 2 Gemini Flash — canlı sistem)
