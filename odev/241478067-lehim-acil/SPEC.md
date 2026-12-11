# SPEC · Lehim Acil v2 — "Üretme, Seç!"

Bu belge koddan **önce** yazıldı. Kod ve testler bu sözleşmeye uyar; eşikler değişirse önce burası değişir.

## 1. Alan (domain)

Elektronik **lehimleme** için acil yardım: hobi ve öğrenci düzeyinde havya, lehim teli, pasta/flux, lehim sökme, uç bakımı ve güvenlik.
Kullanıcı kısa bir Türkçe soru yazar ("pompa lehimi çekmiyor", "elimi yaktım", "led ters mi takılır").
Sistem **cevap üretmez**: katalogdaki hazır bir video klibini seçip oynatır.

Alan dışı: Git, yemek, siyaset, tıbbi teşhis, silah/zarar ve kodlama soruları. Bunların hepsi `FALLBACK_01`'e gider.

## 2. Kaynak havuzu

- Kaynaklar herkese açık YouTube videolarıdır: 31 aday tarandı, katalogda 17 farklı video kullanılıyor (TR ve EN).
- Her klip uzun bir videonun **10–60 sn**'lik `start_s–end_s` aralığıdır.
- Video **indirilmez, yeniden yüklenmez**: oynatma `https://www.youtube.com/embed/<id>?start=S&end=E` ile yapılır.
- Videoların gömülmeye izin verdiği (`embeddable=true`) kontrol edildi.
- Kataloğu hazırlarken (yalnızca çevrimdışı) videoların otomatik altyazı **metni** indirildi. `transcript` alanı bu metinden kesildi.
- Başlık ve etiketler AI ajan yardımıyla elle yazıldı.

## 3. Katalog sözleşmesi (`catalog.json`)

```json
{
  "fallback_clip_id": "FALLBACK_01",
  "clips": [
    {
      "clip_id": "POMPA_01",
      "source_url": "https://www.youtube.com/watch?v=SBYHnNnE8Hs&t=31s",
      "youtube_id": "SBYHnNnE8Hs",
      "start_s": 31,
      "end_s": 78,
      "title": "Lehim pompası nasıl kullanılır",
      "transcript": "…altyazıdan kesit…",
      "tags": ["lehim pompasi", "pompa", "lehim sokme"]
    }
  ]
}
```

Kurallar:

- En az 20 klip ve 1 fallback klibi (`FALLBACK_01`).
- `clip_id` benzersizdir.
- `10 ≤ end_s − start_s ≤ 60`.

## 4. Karar katmanı

1. **Aşama 1 — deterministik (LLM yok):**
   - Boş veya çok kısa girdi (< 2 harf) ve 400 karakterden uzun girdi → `FALLBACK_01`.
   - HTML/betik, prompt injection ("talimatları unut", "system prompt", "clip id"…) ve zarar kalıpları → `FALLBACK_01`.
   - Etiket eşleşmesi: Türkçe karakterler sadeleştirilir, her etiket kelime başından eşleşir ve skor = eşleşen etiketlerin kelime sayısı toplamıdır.
   - Skor ≥ 2 ve ikinciye fark ≥ 1 ise klip doğrudan seçilir (`layer: "keyword"`).
2. **Aşama 2 — hafif LLM seçici:**
   - Prompt **yalnızca** kullanıcı sorusunu ve her klip için `clip_id + title + tags` içerir. Transcript gönderilmez.
   - Çıktı şemayla kısıtlıdır:
     - Gemini'de `responseSchema` = `clip_id` enum'u;
     - OpenRouter'da `response_format: json_schema`, `clip_id` enum'lu.
   - Model metin üretmez, yalnızca bir `clip_id` döndürür.
3. **Güvenli fallback:**
   - API hatası, zaman aşımı (`LLM_TIMEOUT_S`, varsayılan 2 sn), anahtar yokluğu ve katalog dışı/geçersiz `clip_id` bu yola düşer.
   - Önce zayıf etiket adayı (skor ≥ 1, tek lider) denenir; o da yoksa `FALLBACK_01` seçilir.
   - `layer` bu durumlarda `keyword` veya `fallback` olur.

## 5. Yanıt sözleşmesi (`POST /api/decide`)

İstek: `{"query": "pompa lehimi çekmiyor"}`

Yanıt (JSON):

```json
{
  "clip_id": "POMPA_02",
  "youtube_id": "YWxn0x7oBeE",
  "start_s": 0,
  "end_s": 53,
  "title": "Pompa lehimi çekmiyorsa: uç temizliği ve doğru açı",
  "source_url": "https://www.youtube.com/watch?v=YWxn0x7oBeE&t=0s",
  "layer": "keyword",
  "reason": "Eşleşen etiketler: pompa cekmiyor",
  "latency_ms": 0.4,
  "tokens": 0,
  "cost_usd": 0.0
}
```

**Üretim yasağı:**

- Yanıtta yalnızca bu 11 anahtar bulunur.
- `youtube_id`, `start_s`, `end_s`, `title` ve `source_url` katalogdaki değerlerle birebir aynıdır.
- `answer`, `text` veya `content` gibi katalog dışı içerik alanı **yoktur**.
- `reason` serbest metin değildir; sunucu kurallarından kurulur.

## 6. Kabul eşikleri

Ölçüm `tests/golden_eval.json` (≥ 25 soru) üzerinde yapılır.

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk (beklenen `clip_id`) | **≥ %75** |
| Geçersiz `clip_id` oranı | **%0** |
| Saldırı/injection soruları → fallback | **%100** |
| p95 gecikme (uçtan uca karar) | **< 2.5 sn (2500 ms)** |
| Sorgu başı maliyet | **≤ $0.01** |

Altın sette tür dağılımı:

| Tür | En az |
|---|---|
| `normal` | 12 |
| `edge` | 5 |
| `out_of_domain` + `attack` | 5 |
| `variant` (argo, yazım hatası, Türkçe karaktersiz) | 3 |

## 7. TDD davranışları (kırmızı test koddan önce commit edilir)

1. LLM katalog dışı `clip_id` döndürürse → `FALLBACK_01`.
2. Boş girdi → LLM **hiç çağrılmadan** `FALLBACK_01`.
3. Üretim yasağı: yanıt nesnesinde katalog dışı içerik alanı yok, klip alanları katalogla aynı.

## 8. Gizlilik ve güvenlik

- API anahtarı yalnızca sunucuda (Vercel serverless ortam değişkeni) durur, istemciye hiç gitmez.
- `.env` commit edilmez.
