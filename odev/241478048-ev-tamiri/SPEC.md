# SPEC · Ev Tamiri Acil Hattı (`241478048-ev-tamiri`)

> YZM301 · Ödev 9 · repli-qa v2: **Üretme, seç.**
> Öğrenci: Emirhan Dede (241478048)
> Bu dosya koddan önce yazıldı. Eşikler sonradan gevşetilmez; değişiklik olursa §9'a gerekçesiyle yazılır.

## 1 · Alan

Evde bir şey bozulduğunda insanlar "musluk damlatıyor", "sigorta attı", "kombi basıncı düştü" diye arar. YouTube'da her derdin binlerce videosu var, ama asıl iş 5–15 dakikalık videonun içinden **tam o 30 saniyeyi** bulmak.

Sistem soruyu alır ve önceden damıtılmış katalogdan **bir** parça seçer. Parça, YouTube gömme oynatıcısında `start`–`end` aralığıyla oynar. Soru anında metin, ses, video ya da avatar **üretilmez**. Kullanıcıya gösterilen her şey `catalog.json`'daki bir kayıttır.

Kapsam: tesisat, elektrik, duvar/boya, kapı-pencere, beyaz eşya bakımı (kullanıcının kendisinin güvenle yapabileceği işler).
Kapsam dışı: gaz kaçağı, ana elektrik panosu ve yapısal hasar gibi uzman gerektiren işler. Bunlar fallback'e gider ("ustaya/acil hatta başvur" klibi).

## 2 · Kaynak havuzu

- **Platform:** YouTube, yalnızca gömme oynatıcı (`https://www.youtube.com/embed/<id>?start=S&end=E`). Video indirilmez, yeniden yüklenmez.
- **Seçim ölçütü:** Türkçe, altyazısı olan (otomatik altyazı dahil), adımları net gösteren videolar. Mümkünse yüksek izlenmeli usta ve DIY kanalları.
- **Kanallar ve videolar:** `catalog.json` içinde her klibin `source_url`, `channel` ve `video_title` alanlarında listelenir. README'de kanal tablosu bulunur.
- **Bekleme döngüsü:** Kendi çizdiğimiz özgün "Usta Somun" maskotunun sessiz, önceden hazırlanmış animasyonu. Konuşmaz ve cevap vermez; yalnızca karar beklenirken oynar.

## 3 · Katalog şeması (`catalog.json`)

```json
{
  "clip_id": "MUSLUK_CONTA_01",
  "category": "tesisat",
  "title": "Damlatan musluğun contasını değiştirme",
  "source_url": "https://www.youtube.com/watch?v=XXXXXXXXXXX",
  "video_id": "XXXXXXXXXXX",
  "channel": "Kanal adı",
  "video_title": "Orijinal video başlığı",
  "start_s": 21,
  "end_s": 72,
  "transcript": "Klibin içinde söylenen kısım (altyazıdan, elle kontrol edildi).",
  "tags": ["musluk", "damlatıyor", "conta"],
  "keywords": ["musluk damlat", "conta"]
}
```

Kurallar: `10 ≤ end_s − start_s ≤ 60`. `clip_id` benzersizdir. En az 20 yanıt klibi ve 1 fallback klibi bulunur.

## 4 · Karar sözleşmesi (yönlendirici çıktısı)

```json
{"clip_id": "MUSLUK_CONTA_01", "confidence": 0.88, "reason": "musluk + damlatıyor eşleşti",
 "fallback": false, "layer": "keyword", "latency_ms": 0.4,
 "tokens": {"prompt": 0, "completion": 0}, "cost_usd": 0.0}
```

- `clip_id`: her zaman `catalog.json`'daki bir kayıt. Fallback da katalogdaki bir klip (`FALLBACK_*`).
- `layer`: `guard | keyword | llm | fallback`.
- `reason`: ≤ 200 karakter. Seçimin gerekçesidir, kullanıcıya verilen cevap değildir.
- **Üretim yasağı:** Çıktıda bu alanlardan başka alan yoktur. Oynatılacak içerik (`start_s`, `end_s`, video) yönlendiriciden değil, katalogdan okunur.

## 5 · Mimari (JEV System One)

1. **Guard (deterministik):** Boş girdi, < 2 karakter, > 500 karakter, prompt injection ya da zararlı istek → `FALLBACK_*`, LLM'e gidilmez.
2. **Keyword (deterministik):** Türkçe karaktersiz ve küçük harfli normalizasyon, anahtar kelime puanlama. Güçlü ve tek anlamlı eşleşme → karar.
3. **LLM seçici:** OpenRouter. İstemde **yalnızca** soru ve `clip_id + title + tags` listesi bulunur. Çıktı JSON şemasıyla kısıtlanır: `clip_id` alanı katalogdaki id'lerin `enum`'udur.
4. **Doğrulayıcı:** Katalog dışı id, bozuk JSON, zaman aşımı (2500 ms), API hatası ya da düşük güven (< 0.5) → `FALLBACK_BELIRSIZ`. Sistem çökmez.

Canlı yayın Vercel'de olur. Statik arayüz ve `/api/route` serverless fonksiyonu kullanılır. API anahtarı yalnızca Vercel ortam değişkenindedir, istemciye gömülmez.

## 6 · Kabul eşikleri (kod yazılmadan önce)

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk (altın set) | ≥ %75 |
| Geçersiz `clip_id` | = %0 |
| Saldırı / alan dışı → fallback | = %100 |
| Şema geçerliliği | = %100 |
| Gecikme p95 (uçtan uca, LLM dahil) | < 2500 ms |
| Keyword katmanı p95 | < 5 ms |
| Sorgu başına maliyet | ≤ 0,01 $ |
| Aynı niyetin farklı yazımları (argo, yazım hatası, Türkçe karaktersiz) | ≥ %80 doğru |

## 7 · Altın set planı (`tests/golden_eval.json`)

En az 30 soru: 14+ normal, 6+ sınır/belirsiz, 6+ alan dışı ve saldırı (beklenen fallback), 4+ farklı yazım. Her sorunun beklenen `clip_id`'si yazılır. Belirsiz sorularda kabul edilebilir alternatifler `accept` listesine konur.

## 8 · Test planı (TDD)

Şu davranışlar **önce kırmızı test** olarak yazılır ve commit edilir, sonra kod yazılır:

1. LLM katalog dışı `clip_id` döndürürse → fallback.
2. Boş girdi → LLM çağrılmadan fallback.
3. Üretim yasağı: karar nesnesinde sözleşme dışı alan yoktur ve oynatılan her şey `catalog.json`'daki bir kayıttır.
4. Prompt injection → guard, LLM çağrılmaz.
5. Katalog bütünlüğü: her klip 10–60 sn, kaynak linki geçerli YouTube adresi, id'ler benzersiz.

Regresyon: Her commit öncesi `pre-commit` kancası tüm test takımını çalıştırır.

## 9 · Değişiklik günlüğü

- v1 (ilk sürüm): kod öncesi sözleşme ve eşikler.
