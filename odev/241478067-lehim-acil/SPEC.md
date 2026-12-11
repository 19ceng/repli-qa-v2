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

---

# Ödev 10 — Lehim Teşhis Ağacı (deterministik içerik üretimi)

## 10.1 Fikir

Ödev 9'da kullanıcı tek bir soru yazıp tek bir klip alıyordu. Gerçek arıza ise çoğu zaman birkaç belirtinin bir arada görülmesidir: hem uç lehim tutmuyor hem bağlantılar mat. Bu sayfada kullanıcı **belirtileri işaretler** (ya da serbest metin yazar). Sistem bu belirtilerden **deterministik** olarak bir onarım akış şeması üretir. Şemayı **Mermaid** (GitHub'da ~80 bin yıldız) çizer. Şemadaki her adım, Ödev 9 kataloğundaki bir YouTube klibine bağlanır.

Mermaid'in demo sayfası elle yazılmış diyagram metnini çizer. Burada ise diyagram metnini **program yazar**. Diyagramın kendisi, kullanıcının durumuna göre üretilen içeriktir.

## 10.2 Determinizm sözleşmesi

`diagnose(symptoms, context)` saf bir fonksiyondur:

- **Aynı girdi her zaman aynı çıktıyı verir.** Aynı belirti kümesi ve bağlam, belirtiler hangi sırayla verilirse verilsin, bayt bayt aynı Mermaid metnini ve aynı adım listesini üretir.
- Rastgelelik, saat ya da ağ yoktur; LLM çağrılmaz.
- **Sıralama anahtarı:** (faz sırası, en düşük belirti önceliği, belirti içindeki sıra, clip_id). Fazlar şöyledir: alet → hazırlık → sökme → onarım → kontrol → temizlik → doğrulama.
- **Tekilleştirme:** Aynı klip birden çok belirtiden gelse de tek adım olur.
- **Doğrulama:** En az bir belirti varsa son adım her zaman `SUREKLILIK_01` (multimetre testi) olur.

## 10.3 Güvenlik

- Şema etiketleri **yalnızca** `teshis.json` ve `catalog.json` içindeki güvenilir metinden gelir. Kullanıcının serbest metni şemaya hiç girmez; yalnızca belirti id'lerine eşlenir.
- Bilinmeyen belirti id'leri şemaya alınmaz; `ignored` alanında geri bildirilir.
- Mermaid tarayıcıda `securityLevel: 'strict'` ile çalışır; `click` geri çağrıları kullanılmaz.

## 10.4 TDD davranışları (kırmızı testler `tests/test_diagnose.py`, koddan önce commit edilir)

1. Belirtilerin sırası değişse de Mermaid metni ve adımlar aynı kalır.
2. Çıktıdaki her `clip_id` katalogda vardır, ve `teshis.json`'daki her klip katalogda vardır.
3. Bilinmeyen belirti id'si yok sayılır ve `ignored` alanında raporlanır.
4. Alet sorunu onarımdan önce gelir: `uc_tutmuyor` adımları `mat_gri` adımlarından öncedir. `SUREKLILIK_01` her zaman sondadır.
5. Bağlam dalı: `kopru` belirtisi `smd` kartta `SMD_KOPRU_01`, `delikli` kartta `KOPRU_01` adımına gider.
6. Çıktı `flowchart TD` ile başlar. Serbest metindeki karakterler (`"`, `<script>` gibi) şemada görünmez.
7. Serbest metin eşleme: "bacaklar birbirine yapıştı" metni `kopru` belirtisine eşlenir.
8. Boş seçim geçerli ama boş bir şema verir: adım listesi boştur.

## 10.5 Lehim Kliniği genişlemesi (aynı saf fonksiyon, üç yeni çıktı)

`diagnose()` artık aynı girdiden üç ek içerik üretir. Üçü de deterministiktir ve yalnızca güvenilir veriden gelir:

- **`joint_svg`:** Eklemin kesit çizimi (SVG). Her belirtinin `teshis.json` içinde bir `defect` görseli vardır. Seçili her belirti için `data-defect` / `data-symptom` / `data-step` taşıyan bir `<g>` çizilir. `data-step`, o kusuru düzelten ilk adımın numarasıdır. Belirti yoksa sağlıklı eklem çizilir (`data-state="healthy"`). Çizimde `script`, `on*` öznitelikleri ve bağlantı bulunmaz.
- **`timeline`:** Mermaid `gantt` metni. Her adım bir görevdir; süresi klip süresi (izle) ile o fazın `hands_on_s` değerinin (uygula) toplamıdır. Risk puanı 4 ve üstü olan belirtilerden gelen adımlar `crit` olarak işaretlenir. Görev etiketlerinde `:` `;` `#` bulunmaz.
- **`summary`:** `watch_s`, `hands_on_s` ve `total_s` (adımların toplamı) ile `risk` alanı. Risk hesabı şöyledir:
  - Puan, seçili belirtilerin en yüksek `risk` değeridir. Üç veya daha fazla belirti varsa +1 eklenir; puan en fazla 5 olur.
  - Seviye eşlemesi: 0 → yok, 1-2 → düşük, 3 → orta, 4 → yüksek, 5 → kritik.
  - `drivers`, en yüksek riskli belirtilerin sıralı listesidir.

TDD davranışları (`tests/test_clinic.py`):

9. Gantt: `gantt` ile başlar. Görev sayısı adım sayısına eşittir. Etiketlerde ayırıcı karakter yoktur. Yüksek riskli adımlar `crit` olarak işaretlenir.
10. Süre özeti adımların toplamına eşittir. Boş seçimde tüm süreler sıfırdır.
11. Risk eşlemesi ve +1 kuralı tutar.
12. SVG her alt küme için geçerli bir XML'dir. Kusur grupları seçimle birebir örtüşür ve `data-step` doğrudur. Belirtilerin sırası çizimi değiştirmez. Çizimde betik veya olay özniteliği yoktur.

Tarayıcıdaki **onarım modu** ve **determinizm kanıtı** (aynı seçimi 12 farklı sırayla gönderip parmak izlerini karşılaştırma) yalnızca bu çıktıları gösterir; yeni içerik üretmez.
