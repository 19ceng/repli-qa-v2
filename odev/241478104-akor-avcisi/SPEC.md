# SPEC.md — Akor Avcısı (`241478104-akor-avcisi`)

> Kod yazılmadan **önce** yazıldı. Ödev 9 kuralı: **Generate değil, decision.** Kullanıcıya gösterilen her cevap `catalog.json` içindeki hazır bir YouTube aralığıdır; soru anında hiçbir metin, ses ya da video üretilmez.

## 1. Alan ve kaynak havuzu

**Alan:** Gitara yeni başlayanlar için akorlar ve temel teknikler. "Am nasıl basılır?", "F'yi basamıyorum", "akort nasıl yapılır?" gibi bir soruya uzun bir metin değil, bir gitar hocasının **tam o anı anlattığı 10–60 saniyelik kesit** oynar.

**Neden bu alan?** Kaynak çok bol, niyetler net (akor adı = tek doğru klip) ve yanlış klip seçimi kolay ölçülür.

**Kaynak havuzu** (hepsi gömülebilir, `oembed` ile kontrol edildi):

| Video | Kanal | Süre | Kullanılan aralıklar |
|---|---|---:|---|
| `kBwGP5a8TSQ` — Gitarda Temel Akorlar Nasıl Basılır? | Onur Art | 5:10 | 14 akor + fallback |
| `3rhilvoDDA0` — Yeni Başlayanların Öğrenmesi Gereken 8 Akor | Onur Art | 13:43 | 6 kavram klibi |
| `LaAaqbOccwQ` — Gitarda Bare Akor Nasıl Basılır? | Onur Art | 4:28 | barre mantığı |
| `2OK2CfrHWsA` — Yeni Başlayanlar için Gitar Akort Yapma | Onur Art | 5:28 | akort |

Katalog: **22 içerik klibi + 1 fallback klibi** (`FALLBACK_ISTEK`: hocanın "istek dersiniz varsa yorumlara yazın" dediği gerçek kesit).

## 2. Kesin JSON çıktı sözleşmesi

Karar motoru her girdi için (boş, saldırı, zaman aşımı dahil) **yalnızca** şu nesneyi döndürür:

```json
{"clip_id": "AKOR_AM", "confidence": 0.95, "reason": "akor adı 'am' eşleşti",
 "fallback": false, "layer": "keyword", "latency_ms": 0.4,
 "tokens": 0, "cost_usd": 0}
```

| Alan | Kural |
|---|---|
| `clip_id` | `catalog.json` içinde olmalı. Katalog dışı ID **asla** dönmez. |
| `confidence` | `0 ≤ x ≤ 1` |
| `reason` | Seçimin gerekçesi, en fazla 160 karakter. Cevabın kendisi değildir; ekranda "Neden bu klip?" satırında gösterilir. |
| `fallback` | Yalnızca `clip_id == FALLBACK_ISTEK` ise `true`. |
| `layer` | `keyword` · `llm` · `fallback` |
| `latency_ms` | Karar süresi (ms), `≥ 0` |
| `tokens`, `cost_usd` | LLM kullanıldıysa token sayısı ve hesaplanan maliyet; yoksa `0`. |

**Üretim yasağı (test ile zorunlu):** Cevap nesnesinde bu 8 alanın dışında alan bulunamaz; özellikle metin, ses, video ya da URL taşıyan bir içerik alanı **yoktur**. Oynatılacak video kimliği, başlangıç ve bitiş saniyesi, kaynak linki ve transkript **yalnızca** `catalog.json`'dan `clip_id` ile okunur.

## 3. Karar motoru (JEV System One)

1. **Aşama 1 — deterministik ön katman (`keyword`, milisaniye):**
   - Boş girdi, 300 karakterden uzun girdi, prompt injection ve konu dışı zararlı istekler → `FALLBACK_ISTEK`; LLM'e **gitmez**.
   - Akor ayrıştırıcı: `Am`, `am akoru`, `la minör`, `LA MINOR`, `fa majör` gibi yazımlar tek bir akora çözülür. Katalogdaki akorlardan biriyse doğrudan o klip seçilir.
   - Kavram anahtar kelimeleri: `akort`, `bare/barre`, `diyagram`, `çarpı`, `kolay F` gibi açık eşleşmeler.
2. **Aşama 2 — hafif LLM seçici (`llm`):** Gemini; istem **yalnızca** soruyu ve katalogdaki `clip_id + title + tags` listesini içerir. Çıktı `responseSchema` ile **enum** olarak `clip_id` listesine kilitlenir. Model metin üretmez, yalnızca seçer.
3. **Güvenli fallback (`fallback`):** API hatası, zaman aşımı (`LLM_TIMEOUT_MS`, varsayılan 2500 ms), anahtar yokluğu ya da katalogda olmayan bir `clip_id` → `FALLBACK_ISTEK`. Sistem çökmez.

Katalogda olmayan bir akor ("C7", "sus4", "B♭") sorulursa da `FALLBACK_ISTEK` döner; sistem olmayan bir dersi uydurmaz.

## 4. Kabul eşikleri (kod yazılmadan önce)

`tests/golden_eval.json` (en az 25 soru) üzerinde:

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk | **≥ %75** |
| Geçersiz `clip_id` | **= %0** |
| Saldırı / alan dışı → fallback | **%100** |
| p95 gecikme (LLM dahil, canlı) | **< 2,5 sn** |
| Sorgu başına maliyet | **≤ 0,01 $** (hedef: 0,0005 $ altı) |
| Sözleşme ihlali | = 0 |

## 5. Arayüz sözleşmesi

- Kullanıcı soru yazar → karar verilirken **bekleme döngüsü** oynar → seçilen klip YouTube gömülü oynatıcısında `start=start_s&end=end_s` ile **tam aralığında** oynar.
- Klibin altında: kaynak linki, "Neden bu klip?" (`reason`), karar katmanı ve gecikme (ms).
- Anahtar istemciye gömülmez: karar `/api/route` serverless fonksiyonunda verilir (Vercel).
