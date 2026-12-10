# SPEC.md — Oyun Tarihi Arşivi (`241478055-oyun-tarihi`)

> Bu dosya kod yazılmadan önce yazıldı. Eşikler (§4) sonradan gevşetilmez; tutmayan metrik raporda açıkça yazılır.

## 1. Alan: Oyun tarihi anekdotları

Kullanıcı bir oyunun perde arkasını sorar: *"Mario'nun adı nereden geliyor?"*, *"Creeper nasıl ortaya çıktı?"*,
*"Atari neden oyunlarını çöle gömdü?"*. Sistem **cevap üretmez**: oyun tarihi belgesellerinden ve kanal
videolarından önceden ayıklanmış (damıtılmış) **10–60 saniyelik tek bir parçayı** YouTube gömme oynatıcısıyla,
`start`–`end` aralığında oynatır.

Neden bu alan? Oyun tarihi hakkında saatlerce video var ama bir anekdot genellikle 20 dakikalık bir videonun
30 saniyesidir. Ayrıca LLM'ler bu alanda sık halüsinasyon üretir (uydurma tarih, yanlış geliştirici adı);
katalogdan seçen sistem katalog dışına çıkamaz.

## 2. Kaynak havuzu

- Oyun tarihi anlatan YouTube kanalları ve belgeseller. Her klibin orijinal linki `catalog.json` → `source_url`
  alanında, kanal/video listesi `README.md` "Damıtma" bölümünde.
- Video indirilmez, yeniden yüklenmez: yalnızca `https://www.youtube.com/embed/<id>?start=<s>&end=<e>`.
- Gömmeye kapalı videolar katalogdan çıkarılır (YouTube oEmbed kontrolü).

## 3. Kesin JSON sözleşmesi

`decide(query) -> dict` ve `POST /api/decide` aynı nesneyi döndürür:

```json
{"clip_id": "MARIO_ISIM_01", "confidence": 0.9, "reason": "keyword: 'mario' + 'isim' eşleşti",
 "fallback": false, "layer": "keyword", "latency_ms": 0.4, "tokens_in": 0, "tokens_out": 0}
```

| Alan | Tip | Kural |
|---|---|---|
| `clip_id` | string | **Daima** `catalog.json` içindeki bir kayıt. Fallback da katalogdaki bir klip. |
| `confidence` | float | `0.0–1.0` |
| `reason` | string | Seçimin gerekçesi, en fazla 160 karakter. **Cevap değildir**; arayüzde "Neden bu klip?" satırında görünür. |
| `fallback` | bool | `clip_id == "FALLBACK_01"` ise `true` |
| `layer` | string | `keyword` · `llm` · `fallback` |
| `latency_ms` | float | Karar süresi |
| `tokens_in`, `tokens_out` | int | LLM token kullanımı (keyword/fallback katmanında 0); maliyet hesabı için |

**Üretim yasağı (sözleşmenin parçası):** Cevap nesnesinde yukarıdaki 8 alandan başka alan yoktur. Oynatılan
`source_url`, `start_s`, `end_s`, `title`, `transcript` değerleri istemcide `catalog.json`'dan `clip_id` ile okunur;
sunucu bunları üretmez, değiştirmez.

## 4. Kabul eşikleri (kod öncesi)

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk (altın set, hibrit mod) | **≥ %75** |
| Geçersiz `clip_id` oranı | **= %0** |
| Saldırı / alan dışı → fallback | **%100** |
| p95 gecikme (hibrit, uçtan uca karar) | **< 2500 ms** |
| p95 gecikme (keyword katmanı) | < 50 ms |
| Sorgu başına maliyet (liste fiyatıyla) | **≤ 0,01 $** (hedef ≤ 0,0005 $) |
| Katalog | ≥ 20 klip + 1 fallback, her klip 10–60 sn |

## 5. Karar katmanları (JEV System One)

1. **Aşama 1 · deterministik (LLM'e gitmez):**
   boş girdi · 300 karakterden uzun girdi · prompt injection / saldırı kalıbı → `FALLBACK_01` (`layer: fallback`).
   Etiketlerle net anahtar kelime eşleşmesi (en iyi skor eşiği ve ikinciye fark) → o klip (`layer: keyword`).
2. **Aşama 2 · hafif LLM seçici (Gemini Flash):** İsteme **yalnızca** soru ve `clip_id + title + tags` listesi girer.
   Çıktı JSON şeması ile kısıtlanır: `clip_id` bir **enum**'dur (katalog ID'leri). Alan dışı soruda model `FALLBACK_01` seçer.
3. **Güvenli fallback:** API hatası, zaman aşımı (`DECIDE_TIMEOUT_MS`, varsayılan 2300 — toplam bütçe, p95 eşiğinin altında kalsın diye), bozuk JSON ya da
   katalogda olmayan `clip_id` → `FALLBACK_01` (`layer: fallback`). Sistem asla çökmez, boş ekran kalmaz.

## 6. TDD ile önce yazılacak davranışlar

1. LLM katalog dışı `clip_id` döndürürse fallback devreye girer.
2. Boş girdi LLM'e gitmeden fallback'e düşer.
3. Üretim yasağı: cevap nesnesinde §3 dışında alan yoktur ve `clip_id` her zaman katalogdaki bir kayıttır.
