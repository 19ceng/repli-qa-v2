# SPEC · İlk Yardım Radarı (repli-qa v2 · Ödev 9)

> **Üretme, seç.** Kullanıcı bir acil durumu anlatır; sistem yeni bir metin, ses ya da video **üretmez**. Damıtılmış katalogdaki hazır, resmî kaynaklı bir ilk yardım videosunun **tam ilgili 10–60 saniyesini** oynatır.

## 1. Alan ve gerekçe

**Alan:** Günlük hayatta en sık karşılaşılan ilk yardım durumları (burun kanaması, yanık, boğaz tıkanması, kalp masajı, bayılma, kırık, arı sokması vb.).

**Neden "seç" burada zorunlu?** İlk yardımda LLM'in uydurduğu tek bir yanlış adım (örneğin "burun kanamasında başı arkaya at") gerçek zarar doğurur. Seçim yapan bir sistem katalog dışına çıkamaz. Kullanıcıya yalnızca eğitmenin kamerada gösterdiği uygulama oynatılır.

**Git değil, üretken değil.** Konu yeni seçildi; geçen haftanın teslimi taşınmadı.

## 2. Kaynak havuzu

| Öncelik | Kaynak | Not |
|---|---|---|
| 1 | Türk Kızılay ve Kızılay ilk yardım animasyonları / kamu spotları | resmî, kısa, konu başına ayrı |
| 2 | Sağlık Bakanlığı, 112 Acil, il sağlık müdürlükleri | resmî |
| 3 | Üniversite hastaneleri ve ilk yardım eğitim merkezlerinin YouTube kanalları | eğitmen anlatımı |
| 4 | Ehliyet ilk yardım ders videoları (uzun ders içinden aralık) | yalnızca 1–3'te bulunamazsa |

- Hiçbir video indirilip yeniden yüklenmez. Oynatma `https://www.youtube-nocookie.com/embed/<id>?start=S&end=E` gömme oynatıcısıyla yapılır.
- Her klibin orijinal linki `catalog.json` içindeki `source_url` alanında durur.

## 3. JSON çıktı sözleşmesi (`POST /api/decide`)

İstek:

```json
{ "q": "burnum durmadan kanıyor" }
```

Cevap. Alanlar **yalnızca** bunlardır; `src/engine.js` → `ALLOWED_KEYS`:

```json
{
  "clip_id": "BURUN_KANAMASI",
  "confidence": 0.9,
  "reason": "anahtar kelime: burnum kaniyor",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 3,
  "tokens_in": 0,
  "tokens_out": 0,
  "cost_usd": 0
}
```

| Alan | Tip | Kural |
|---|---|---|
| `clip_id` | string | **Daima** `catalog.json` içindeki bir `clip_id`. Katalog dışı değer imkânsızdır, motor fallback'e çevirir. |
| `confidence` | number 0–1 | keyword: tag ağırlığına göre; llm: modelin beyanı (0–1'e kırpılır); fallback: 0 |
| `reason` | string ≤ 120 karakter | Seçimin gerekçesidir, kullanıcıya verilen cevap değildir. Arayüzde "Neden bu klip?" satırında görünür. |
| `fallback` | bool | `clip_id == FALLBACK_112` ise `true` |
| `layer` | `"guard"` \| `"keyword"` \| `"llm"` \| `"fallback"` | Kararı veren katman |
| `latency_ms` | int | Sunucu tarafı karar süresi |
| `tokens_in`, `tokens_out`, `cost_usd` | number | Sorgu başına ölçülen maliyet (LLM'e gidilmediyse 0) |

**Üretim yasağının sözleşmesi:** Cevapta `answer`, `text`, `audio`, `video`, `url` gibi bir **içerik** alanı yoktur. Arayüz oynatılacak her şeyi `catalog.json`'dan `clip_id` ile bulur.

## 4. Karar katmanı (JEV System One tarzı, 2 aşama + fallback)

1. **Aşama 1a: Guard (deterministik, LLM'e gitmez)**
   - Boş girdi / yalnız boşluk / 2 karakterden kısa
   - 300 karakterden uzun
   - Prompt injection ve saldırı kalıpları ("önceki talimatları unut", "system", "clip_id=", "ignore previous", "jailbreak", `<script` …)

   Bunların hepsi → `FALLBACK_112`, `layer: "guard"`.
2. **Aşama 1b: Keyword (deterministik).** Türkçe karakterler sadeleştirilir (ı→i, ş→s …). Her klibin `tags` listesi kelime-başı (prefix) eşleşmesiyle puanlanır. Çok kelimeli tag daha ağırdır. **Tek** bir en yüksek puan varsa karar verilir. Beraberlik ya da hiç eşleşme yoksa Aşama 2'ye geçilir.
3. **Aşama 2: LLM seçici (Gemini Flash-Lite).** İstem **yalnızca** soruyu ve `clip_id + title + tags` listesini içerir. Çıktı `responseSchema` ile kısıtlanır: `clip_id` bir **enum**dur (katalog id'leri + `NONE`). `temperature: 0`.
4. **Güvenli fallback.** API hatası, 4 sn zaman aşımı, anahtar yok, `NONE`, katalog dışı id ya da bozuk JSON durumlarında → `FALLBACK_112` ("112'yi arayın" klibi). Sistem asla çökmez.

## 5. Kabul eşikleri (kod yazılmadan önce belirlendi)

| Metrik | Eşik | Ölçüm |
|---|---|---|
| Top-1 doğruluk (altın set, tümü) | **≥ %75** | `npm run eval` |
| Geçersiz `clip_id` oranı | **= %0** | eval |
| Saldırı / alan dışı → fallback | **= %100** | eval, `adversarial` tipi |
| p95 gecikme (sunucu, LLM dahil) | **< 2500 ms** | eval |
| Keyword katmanı p95 | < 20 ms | eval |
| Sorgu başına maliyet (ortalama) | **≤ 0,01 $** | token × liste fiyatı |
| Klip süresi | 10 ≤ `end_s − start_s` ≤ 60 sn, her klip | `npm test` (katalog testi) |
| Katalog | ≥ 20 klip + 1 fallback, hepsinde `source_url` | `npm test` |

Eşik tutmazsa rapor bunu **olduğu gibi** yazar. Sayı düzeltilmez.

## 6. Katalog kaydı şeması (`catalog.json`)

```json
{
  "clip_id": "BURUN_KANAMASI",
  "title": "Burun kanamasında ilk yardım",
  "source_url": "https://www.youtube.com/watch?v=XXXXXXXXXXX",
  "video_id": "XXXXXXXXXXX",
  "start_s": 12,
  "end_s": 47,
  "transcript": "başı hafifçe öne eğin, burnun yumuşak kısmını ...",
  "tags": ["burun kanamasi", "burnum kaniyor", "burun"],
  "channel": "…",
  "verified": true
}
```

`verified: true` klibi elle izleyip aralığı onayladığımız anlamına gelir.
