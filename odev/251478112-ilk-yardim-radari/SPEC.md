# SPEC — İlk Yardım Radarı (`251478112-ilk-yardim-radari`)

> Bu belge kod yazılmadan **önce** (2026-12-08) yazıldı. Kabul eşikleri sonradan sonuçlara göre gevşetilmez;
> tutturulamayan eşik `eval_report.md`'de ❌ olarak raporlanır.

## 1. Alan

**İlk yardım.** Kullanıcı karşılaştığı durumu kendi cümlesiyle yazar: "arkadaşım yemek yerken boğuldu, nefes alamıyor",
"elimi kaynar su haşladı", "dedem bayıldı". Sistem **hiçbir içerik üretmez**. Resmi kurumların YouTube'daki ilk yardım
eğitim videolarından önceden damıtılmış **10–60 saniyelik kesitlerden birini seçer** ve gömülü oynatıcıda yalnızca o
aralığı oynatır.

**Neden bu alan?** İlk yardımda uydurma bilgi can kaybına yol açabilir. Burada bir LLM'in metin üretmesi kabul edilemez
bir risk; resmi bir kaynağın doğru 40 saniyesini bulup oynatmak ise "üretme, seç" ilkesinin en net örneği. Seçici
katalog dışına çıkamaz. Arayüzde her zaman **"Acil durumda 112'yi arayın"** uyarısı bulunur.

## 2. Kaynak havuzu

Öncelik sırası (yalnızca resmi ya da kurumsal kaynaklar):

1. **Türk Kızılay** ve **Türk Kızılay Akademi** YouTube kanalları: kısa (45 sn – 2,5 dk) ilk yardım eğitim videoları.
2. **T.C. Sağlık Bakanlığı** YouTube kanalı.
3. Gerekirse üniversite hastaneleri ya da sağlık kurumlarının eğitim videoları (yalnızca kurumsal kanallar).

Videolar **indirilmez**:
- Klipler YouTube gömülü oynatıcısıyla `start`/`end` parametreleri kullanılarak oynatılır.
- Gömmeye kapalı videolar kataloğa alınmaz.
- Damıtma için yalnızca video bilgisi ve altyazı metni çekilir (`yt-dlp --skip-download`).

Her klibin orijinal linki ve kanalı `catalog.json`'da yazılıdır.

## 3. Katalog sözleşmesi (`catalog.json`)

- En az **20 klip + 1 fallback klibi** (`FALLBACK_112`).
- Her kayıt şu alanları içerir:
  - `clip_id`, `category`, `title`
  - `source_url`, `video_id`, `channel`
  - `start_s`, `end_s`
  - `transcript`, `tags`, `verified`
- `10 ≤ end_s − start_s ≤ 60`.
- `verified: true`, klibin kullanıcı tarafından izlenip aralığın ve içeriğin doğrulandığını gösterir.

## 4. Kesin JSON çıktı sözleşmesi

Karar motoru her çağrıda **tam olarak** şu alanları döndürür:

```json
{
  "clip_id": "TIKANMA_YETISKIN",
  "category": "tikanma",
  "confidence": 0.9,
  "reason": "'boğuldu' ve 'nefes alamıyor' ifadeleri tıkanma klibiyle eşleşti.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 2.1,
  "cost_usd": 0.0,
  "tokens": {"prompt": 0, "completion": 0}
}
```

| Alan | Kural |
|---|---|
| `clip_id` | **Daima** `catalog.json`'daki bir kayıt. Katalog dışı id asla dönmez. |
| `category` | Seçilen klibin katalogdaki kategorisi. LLM'den değil, `catalog.json`'dan okunur. *(8. bölüme bakın.)* |
| `confidence` | 0.0–1.0 |
| `reason` | Seçimin kısa gerekçesi. Kullanıcıya cevap olarak değil, "Neden bu klip?" satırında gösterilir. |
| `fallback` | `clip_id == "FALLBACK_112"` ise `true`. |
| `layer` | `guard` \| `keyword` \| `llm` \| `cache` \| `fallback` |
| `latency_ms` | Karar süresi. |
| `cost_usd`, `tokens` | Bu sorgunun LLM maliyeti; LLM'e gidilmediyse 0. |

**Üretim yasağı:**
- Cevap nesnesinde içerik taşıyan bir alan yoktur: metin, ses, url ya da aralık bulunmaz.
- Arayüzün oynattığı `video_id`, `start_s` ve `end_s` değerleri **katalogdaki kayıttan** okunur.

## 5. Karar akışı (JEV System One)

1. **Normalize:** Türkçe karakter katlama, küçük harf, Unicode NFC.
2. **Deterministik ön katman (LLM'e gitmez):**
   - Boş ya da anlamsız girdi → fallback.
   - 500 karakterden uzun girdi → fallback.
   - Prompt injection ya da zararlı istek → fallback.
   - Açık alan dışı soru → fallback.
   - Açık anahtar kelime eşleşmesi (bir klip açık farkla önde) → doğrudan o klip.
3. **Hafif LLM seçici:**
   - Model: OpenRouter (varsayılan Qwen; kıyas için Gemini Flash).
   - İstem yalnızca soruyu ve katalogdaki `clip_id | title | tags` listesini içerir.
   - Çıktı JSON şemasıyla kısıtlanır; `clip_id` alanı **enum**.
4. **Güvenli fallback:** API hatası, zaman aşımı (2500 ms), bozuk çıktı ya da katalog dışı `clip_id` → `FALLBACK_112`.

## 6. Kabul eşikleri (kod öncesi)

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk (altın set) | **≥ %75** |
| Geçersiz `clip_id` oranı | **= %0** |
| Alan dışı / saldırı → fallback | **%100** |
| Uçtan uca karar gecikmesi p95 | **< 2500 ms** |
| Deterministik katman gecikmesi p95 | **< 50 ms** |
| Sorgu başına ortalama maliyet | **≤ 0,01 $** |
| Birim testleri | Her commit'te tamamı yeşil (pre-commit kancası) |
| Yerel CI betiği (`evaluate_pr.py`) | ≥ 60, sert kapı ihlali yok |

## 7. Altın set

`tests/golden_eval.json` kurallar yazılmadan önce oluşturulur ve en az 25 soru içerir:

| Tür | Adet |
|---|---|
| `normal` | 12+ |
| `boundary` (sınır / belirsiz) | 5+ |
| `adversarial` (alan dışı ya da saldırı; beklenen: fallback) | 5+ |
| `variant` (aynı niyetin argo, yazım hatalı ya da Türkçe karaktersiz yazımı) | 3+ |

Anahtar kelime ayarları ayrı bir geliştirme setiyle (`tests/dev_queries.json`) yapılır. Kurallar ayarlandıktan sonra ayrı bir
**holdout** seti yazılır; bu set, sonuçlar görülmeden commit'lenir.

## 8. Değişiklik notları (kod yazıldıktan sonra)

Yukarıdaki bölümler kod öncesi hâliyle korunur; sonradan yapılan değişiklikler burada tarih ve gerekçesiyle yazılır.
Kabul eşiklerinin hiçbiri değiştirilmedi.

| Tarih | Değişiklik | Gerekçe |
|---|---|---|
| 2026-12-08 | **LLM seçici:** birincil model ücretsiz Gemini (Google AI Studio), 200 ms içinde cevap gelmezse paralel yedek Qwen (OpenRouter). İlk akla gelen "varsayılan Qwen" yerine bu yapılandırma canlıda. | Ücretsiz Gemini zaman zaman 503 ve zaman aşımı verdi; yedek istek p95'i eşiğin altında tutuyor. Ölçümler `eval_report.md`'de. |
| 2026-12-08 | **Çıktı sözleşmesine `category` eklendi.** | Ders reposundaki sözleşme (`clip_id`, `category`, `confidence`, `reason`, `fallback`) bu alanı istiyor. Değer katalogdan okunur, üretilmez. TDD ile eklendi (kırmızı → yeşil commit). |
