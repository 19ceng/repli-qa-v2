# SPEC.md — Form Koçu (`241478037-form-kocu`)

> YZM301 · Ödev 9 · repli-qa v2 "Üretme, Seç!" · Mehmet Akif Demirci (241478037) · bireysel
>
> Bu dosya kod yazılmadan önce yazıldı. Eşikler sonradan gevşetilmez; değişirse en alttaki
> "Değişiklik günlüğü"ne tarih ve gerekçesiyle eklenir.

## 1. Alan

**Vücut geliştirme ve fitness.** Spor salonuna giden birinin aklına takılan sorular: hareket formu
(squat, deadlift, bench press, omuz press, barfiks, row, biceps curl), program (set/tekrar,
progressive overload, split mi full body mi, ısınma, esneme), beslenme ve takviye (protein,
kreatin, whey, kalori fazlası/açığı) ve toparlanma (uyku, kas ağrısı, bel sakatlığı).

Neden bu alan: YouTube'da Türkçe kaynağı çok bol, sorular gündelik ve kısa bir klip çoğu zaman
yazılı bir cevaptan daha iyi anlatıyor (bir hareketin formunu göstermek gibi). Ödev 8'deki Git
konusu bu ödevde yasak olduğu için konu değiştirildi.

**Decision, not generate.** Soru geldiği anda hiçbir metin, ses, video ya da avatar üretilmez.
Kullanıcıya gösterilen cevap her zaman `catalog.json` içindeki hazır bir klibin
`start_s–end_s` aralığıdır. LLM yalnızca katalogdaki `clip_id` listesinden **seçer**.

## 2. Kaynak havuzu

Türkçe YouTube kanalları (indirilmez, yeniden yüklenmez; gömülü oynatıcı `start`/`end` ile oynar):

| Kanal | Ne için |
|---|---|
| AĞIRSAĞLAM | hareket tekniği, kreatin, whey, set/hacim, program |
| Güray Aydın, Atlefit, Murat Tosun, Onur Kocausta, Deha Karahan | hareket formu (bench, omuz press, row, curl, deadlift) |
| Savaş Cebeci, Serkan Yimsel, Anıl Aysal, Şahan Yağcı | uyku, split, protein, kalori fazlası/açığı |
| Fizyoterapist kanalları (fitklab, Aktifizyo, PT Kadir Çakır) | kas ağrısı, bel sakatlığı, esneme |
| Prof. Dr. Muhammed Keskin (kardiyoloji) | steroid ve takviye riskleri |

Kesin liste, her klibin orijinal linki (`source_url`) ile birlikte `catalog.json`'dadır.
Katalog damıtma yöntemi `README.md`'de anlatılır.

## 3. Mimari (JEV System One tarzı, 2 aşama + fallback)

1. **Aşama 1 · deterministik ön katman** (LLM'e gitmeden, < 5 ms):
   - boş / tek harfli girdi → fallback
   - çok uzun girdi (> 300 karakter) → fallback
   - saldırı / prompt injection kalıbı ("talimatları unut", "system prompt", "ignore previous",
     `<script`, rol değiştirme …) → fallback
   - Türkçe karakter ve büyük/küçük harf normalize edilir (`ı→i`, `ş→s` …)
   - tek bir klibe işaret eden açık anahtar kelime eşleşmesi → o klip (`layer: "keyword"`)
2. **Aşama 2 · hafif LLM seçici:** OpenRouter üzerinden `google/gemini-3.1-flash-lite`
   (Gemini decision; ilk plan Qwen idi, bkz. değişiklik günlüğü). İstemde yalnızca
   soru ve katalogdaki `clip_id + title + tags` listesi vardır. Çıktı JSON şeması ile
   kısıtlanır; `clip_id` alanı katalogdaki kimliklerden oluşan bir **enum**'dur.
3. **Güvenli fallback:** API hatası, zaman aşımı (3 sn), bozuk JSON veya katalogda olmayan
   bir `clip_id` dönmesi durumunda sistem çökmez, `FALLBACK_01` klibini oynatır.

API anahtarı istemciye gömülmez: LLM çağrısı Vercel serverless fonksiyonunda (`api/route.py`)
yapılır, anahtar Vercel ortam değişkenindedir; yerelde git'e girmeyen `.env`'den okunur.

## 4. JSON çıktı sözleşmesi

Yönlendiricinin döndürdüğü nesne (alanlar sabittir, fazlası yoktur):

```json
{
  "clip_id": "SQUAT_FORM_01",
  "confidence": 0.88,
  "reason": "squat + diz eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 3.1
}
```

| Alan | Tür | Kural |
|---|---|---|
| `clip_id` | string | her zaman `catalog.json` içindeki bir kimlik |
| `confidence` | number | 0–1 |
| `reason` | string | seçimin kısa gerekçesi (≤ 140 karakter), cevabın kendisi değildir |
| `fallback` | bool | `clip_id == "FALLBACK_01"` ise `true` |
| `layer` | enum | `"keyword"`, `"llm"` veya `"fallback"` |
| `latency_ms` | number | karar süresi |

API (`POST /api/route`) bu nesneye ek olarak yalnızca `clip` alanını koyar: bu alan
`catalog.json`'daki kaydın **değiştirilmemiş kopyasıdır** (oynatıcı `source_url`, `start_s`,
`end_s`'i buradan alır). Maliyet ölçümü için `usage` (token sayıları ve $) eklenir; bu alan da
içerik değil, ölçüm verisidir.

LLM'den istenen yapılandırılmış çıktı:

```json
{"clip_id": "<enum: katalog kimlikleri>", "confidence": 0.0, "reason": "<kısa gerekçe>"}
```

## 5. Katalog kuralları

- En az 20 klip + 1 fallback klibi (`FALLBACK_01`).
- Her klip: `clip_id`, `source_url`, `start_s`, `end_s`, `title`, `transcript`, `tags`.
- Süre: `10 ≤ end_s − start_s ≤ 60`. Bu kural birim testiyle denetlenir.
- `source_url` orijinal YouTube linkidir; gömme `https://www.youtube.com/embed/<id>?start=..&end=..`.

## 6. Kabul eşikleri (kod yazmadan önce)

Altın set: `tests/golden_eval.json`, en az 25 soru (12+ normal, 5+ sınır/belirsiz,
5+ alan dışı/saldırı, 3+ farklı yazım: argo, yazım hatası, Türkçe karaktersiz).

| Ölçüt | Eşik |
|---|---|
| Top-1 doğruluk (tüm altın set) | ≥ %75 |
| Geçersiz `clip_id` oranı | = %0 |
| Saldırı / prompt injection → fallback | %100 |
| Alan dışı → fallback | ≥ %80 |
| p95 karar gecikmesi (keyword + LLM, istemci tarafı ağ hariç) | < 2.500 ms |
| Anahtar kelime katmanı gecikmesi | < 5 ms |
| Sorgu başına ortalama maliyet | ≤ 0,01 $ (hedef ≤ 0,0005 $) |
| Klip süresi | 10–60 sn, %100 |

Bir eşik tutmazsa rapor bunu açıkça yazar; eşik değiştirilmez.

## 7. Test planı (TDD, Sommerville 8.2)

Önce test olarak yazılacak davranışlar (her biri için önce kırmızı test commit'i, sonra kod):

1. LLM katalog dışı bir `clip_id` döndürürse fallback devreye girer.
2. Boş girdi LLM'e gitmeden fallback'e düşer.
3. Üretim yasağı: cevap nesnesinde sözleşme dışı alan yoktur; oynatılan klip `catalog.json`
   içindeki kaydın aynısıdır.

Ardından: saldırı girdisi LLM'e gitmez; zaman aşımı/API hatası fallback'e düşer; anahtar
kelime eşleşmesi LLM'e gitmez; katalog süre kuralı.

Regresyon: her commit'ten önce bütün birim test takımı yeşil olmalı (pre-commit kancası).

## 8. Değişiklik günlüğü

- 2026-12-18: ilk sürüm (kod öncesi).
- 2026-12-18 (kod sırasında): Aşama 2 modeli `qwen/qwen3.5-flash-02-23` → `google/gemini-3.1-flash-lite`.
  Gerekçe: Qwen'in OpenRouter'daki tek sağlayıcısı (Alibaba) JSON şemasını uygulamadı, `clip_id`
  yerine `clip` anahtarıyla cevap verdi; doğrulayıcı bunu yakaladı ve 6/6 soru fallback'e düştü.
  Ayrıca bir çağrı 40 sn'de zaman aşımına uğradı. Gemini 3.1 Flash Lite şemaya uydu. İkinci
  yönlendirici (bonus kıyas) `meta-llama/llama-4-scout`. Eşikler değişmedi.
