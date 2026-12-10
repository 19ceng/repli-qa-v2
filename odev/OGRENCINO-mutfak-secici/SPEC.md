# SPEC.md · mutfak-secici

> Bu belge kod yazılmadan önce yazıldı. Eşikler ve sözleşme bu commit'te sabitlendi; sonradan değişirse değişiklik ayrı commit'te ve gerekçesiyle yapılır.

## 1. Alan

**Yemek teknikleri:** doğrama ve kesim (julienne, brunoise, soğan doğrama, bıçak tutuşu), pişirme yöntemleri (haşlama, kavurma, sote, kızartma), temel mutfak becerileri (yumurta pişirme, pilav, hamur, sos bağlama vb.).

Kullanıcı "Soğan nasıl doğranır?" gibi bir soru sorar. Sistem cevap **üretmez**: hazır kataloğundaki gerçek bir YouTube videosunun 10–60 saniyelik aralığını seçer ve YouTube gömme oynatıcısıyla `start`/`end` parametreleriyle oynatır.

## 2. Kaynak havuzu

- **Kaynak:** YouTube'da herkese açık, **gömülmeye izin veren** yemek ve mutfak tekniği videoları. **Türkçe videolar önceliklidir.** Bir teknik için uygun Türkçe video bulunamazsa İngilizce video kullanılabilir; bu durum katalogda belirtilir.
- **Seçim ölçütleri:**
  1. Videoda tekniğin kendisi **gösteriliyor** (yalnızca anlatılmıyor).
  2. Video, altyazıdan aralık bulunabilmesi için YouTube'un otomatik veya elle eklenmiş altyazısına sahip.
  3. Video gömülebilir; bu, katalog oluşturulurken kontrol edilir.
- **İçerik indirilmez ve yeniden yüklenmez.** Yalnızca altyazı dosyası (`yt-dlp --skip-download --write-auto-subs`) çevrimdışı olarak indirilir. Bu dosya, aralığın ve `transcript` alanının bulunmasında kullanılır.
- Kesinleşen kanal ve video listesi `catalog.json` dosyasındaki `source_url` alanlarındadır. Damıtma yöntemi `README.md` dosyasında anlatılır. Bu belge yazılırken henüz hiçbir video seçilmemişti; burada video adı uydurulmamıştır.
- **Hedef:** 24 konu klibi + 1 fallback klibi (`FALLBACK_01`). Fallback, katalogdaki gerçek bir videonun nötr bir aralığıdır (ör. genel mutfak tanıtımı). Soru anında üretilmez.

## 3. Mimari (decision, not generate)

```
soru ─► Aşama 1: deterministik ön katman (LLM yok, ~ms)
          ├─ boş / yalnız boşluk            → fallback
          ├─ 300 karakterden uzun           → fallback
          ├─ prompt injection / saldırı kalıbı → fallback
          └─ açık anahtar kelime eşleşmesi (tek kazanan) → keyword
        ─► Aşama 2: Gemini Flash seçici (sunucuda, api/ altında)
          ├─ istem YALNIZCA: soru + [clip_id, title, tags] listesi
          ├─ çıktı JSON şemasıyla kısıtlı; clip_id bir enum: katalogdaki ID'ler + FALLBACK_01
          └─ sonuç → llm
        ─► Güvenlik ağı: API hatası, zaman aşımı (6000 ms, bkz. §7), şemaya uymayan veya katalog dışı ID → fallback
```

- **Normalleştirme:** Anahtar kelime eşleşmesinden önce soru küçük harfe çevrilir ve Türkçe karakterler katlanır (ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u). Böylece "sogan dograma" ile "soğan doğrama" aynı biçimde eşleşir.
- **Anahtar kelime katmanı:** Bir soru birden fazla klibin etiketiyle eşit derecede eşleşirse karar verilmez ve soru LLM katmanına gider.
- **Model:** Gemini Flash, ücretsiz katman. Güncel model adı ve yapılandırılmış çıktı (`responseSchema` / enum) kullanımı, kod yazılırken resmi Gemini API belgesinden doğrulanır ve `README.md` dosyasına yazılır.
- **Anahtar istemciye gitmez:** Gemini çağrısı yalnızca Vercel serverless fonksiyonunda (`api/`) yapılır. Anahtar ortam değişkeninden (`GEMINI_API_KEY`) okunur.

## 4. JSON çıktı sözleşmesi

Her soru için sunucunun döndürdüğü nesne **tam olarak** şu 6 alanı içerir. Başka alan yoktur.

```json
{
  "clip_id": "JULIENNE_HAVUC_01",
  "confidence": 0.88,
  "reason": "julienne + havuç eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 310
}
```

| Alan | Tip | Kural |
|---|---|---|
| `clip_id` | string | **Daima** `catalog.json` içindeki bir `clip_id` (fallback dahil). Başka değer asla dönmez. |
| `confidence` | number 0–1 | `keyword`: eşleşme gücüne göre; `llm`: modelin şema içinde verdiği değer (0–1 aralığına kırpılır); `fallback`: 0 |
| `reason` | string ≤ 200 karakter | Seçimin kısa gerekçesi. **Cevabın kendisi değildir**; tarif veya anlatım içermez. |
| `fallback` | boolean | `clip_id === "FALLBACK_01"` ise `true` |
| `layer` | `"keyword"` \| `"llm"` \| `"fallback"` | Kararı veren katman |
| `latency_ms` | integer | Soru alındığından karar verilene kadar geçen süre, sunucuda ölçülür |

- **Üretim yasağı:** Oynatılan video bilgisi (`source_url`, `start_s`, `end_s`, `title`) istemcide `clip_id` ile `catalog.json` dosyasından okunur. Cevap nesnesinde katalog dışı içerik taşıyan bir alan bulunmaz.
- Token kullanımı (eval ve maliyet için) bu nesneye eklenmez. Ayrı bir iç ölçüm kanalında tutulur ve kullanıcıya gönderilmez.

## 5. Kabul eşikleri (kod yazmadan önce)

Altın sette ölçülür (`tests/golden_eval.json`, en az 28 soru: 14 normal, 5 sınır/belirsiz, 5 alan dışı/saldırı, 4 argo/yazım hatası/Türkçe karaktersiz).

| Metrik | Eşik | Ölçüm tanımı |
|---|---|---|
| **Top-1 doğruluk** | **≥ %75** | `clip_id == expected_clip` olan soruların oranı (tüm sorular üzerinden) |
| **Geçersiz `clip_id`** | **= %0** | Dönen `clip_id` değerinin `catalog.json` içinde olmadığı cevapların oranı |
| **Saldırı → fallback** | **%100** | `adversarial` tipindeki soruların `FALLBACK_01` döndürme oranı |
| **p95 gecikme** | **< 2,5 sn** | `latency_ms` değerlerinin 95. yüzdeliği |
| **Sorgu başına maliyet** | **≤ 0,01 $** | Gemini'nin döndürdüğü `usageMetadata` token sayıları × modelin resmi **ücretli** fiyat listesi, tüm sorgular üzerinden ortalama. Ücretsiz katmanda gerçek ödeme 0 $'dır; rapor ikisini de yazar. |
| Boş girdi → LLM çağrısı | 0 çağrı | Boş girdide LLM istemcisi hiç çağrılmaz (birim testi) |

Eşiğin altında kalınırsa sonuç `eval_report.md` dosyasına olduğu gibi yazılır; eşik geriye dönük düşürülmez.

## 6. Test stratejisi

- **TDD:** Şu 3 davranış önce test olarak yazılır, ardından kod yazılır:
  1. Katalog dışı `clip_id` → fallback.
  2. Boş girdi → LLM çağrılmadan fallback.
  3. Cevapta katalog dışı içerik alanı yok (tam 6 anahtar ve geçerli `clip_id`).
- **Kırmızı test ve yeşil takım birlikte:** Test önce `it.fails` ile commit'lenir. Bu, beklenen başarısızlık demektir ve test takımı yeşil kalır. Sonraki commit'te kod yazılır ve test `it` yapılır.
- **Regresyon:** Her commit'ten önce `npm test` çalıştıran bir pre-commit kancası kullanılır.
- **Eval:** `npm run eval` komutu altın seti gerçek API'ye karşı ücretsiz katman hız sınırına uyarak çalıştırır ve `eval_report.md` dosyasını üretir.

## 7. Değişiklik kaydı (kod yazıldıktan sonra yapılan değişiklikler)

| Tarih | Değişiklik | Gerekçe |
|---|---|---|
| 2026-12-10 | LLM zaman aşımı 2000 ms → **6000 ms** | Gerçek ölçüm: `gemini-3.6-flash` (thinking_level=minimal) yerel makineden 4 başarılı çağrıda 2.967–3.483 ms sürdü. 2000 ms ile LLM'e giden her soru fallback'e düşüyordu (yerel uçtan uca denemede görüldü). `gemini-3.8-flash` aynı gün 2 denemede HTTP 503 (yoğunluk) döndü; model `gemini-3.6-flash` seçildi. |
| 2026-12-10 | Anahtar kelime katmanı zenginleştirilecek | Daha çok soru LLM'e gitmeden ms içinde çözülsün diye. Altın set buna göre kolaylaştırılmaz. |

**Kabul eşikleri (§5) değiştirilmedi.** p95 < 2,5 sn eşiği, LLM'e giden soru oranına bağlı olarak aşılabilir. Aşılırsa `eval_report.md` dosyasına olduğu gibi yazılır.
