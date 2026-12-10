# SPEC.md — Satranç Tuzak Acil Servisi v2 (`241478060-satranc-tuzak`)

> Ödev 9 · "Üretme, Seç!" Bu belge kod yazılmadan önce yazıldı. Eşikler değişirse değişiklik ve gerekçesi bu dosyanın sonundaki "Değişiklik günlüğü"ne eklenir.

## 1. Alan ve amaç

**Alan:** Satranç tuzakları, popüler açılışlar, gambitler ve temel mat kalıpları. Git değil, üretken bir konu da değil.

Kullanıcı tahtada gördüğünü yazar: "Rakip atını f7'ye feda etti", "Uzaylı gambiti nedir?", "Koridor matından nasıl korunurum?".
Sistem cevap **üretmez**. Önceden damıtılmış kataloğun içinden bu soruya en iyi karşılık gelen **tek bir video aralığını** seçer ve o aralığı oynatır.

**Generate değil, decision:**
- Soru anında hiçbir metin, ses, video ya da görsel üretilmez.
- Oynatılan her şey `catalog.json` içindeki bir kayıttır: bir YouTube videosunun `start_s`–`end_s` aralığı.
- Sitedeki tahta animasyonu da önceden hazırlanmış katalog içeriğidir (`tools/traps.json` → chess.js ile doğrulanmış hamleler). Soruya göre üretilmez; yalnızca seçilen klibin `board_id` alanı varsa gösterilir.
- Tarayıcının konuşma sentezi (TTS) bu sürümde **kaldırıldı**.
- Yönlendiricinin döndürdüğü `reason` alanı seçimin gerekçesidir, cevabın kendisi değildir.

## 2. Kaynak havuzu

Yalnızca YouTube'da herkese açık satranç eğitim videoları. Videolar indirilmez ve yeniden yüklenmez; **gömme oynatıcı** `start` ve `end` parametreleriyle kullanılır (`https://www.youtube.com/embed/<id>?start=…&end=…`).

Aday kanallar (kesin liste ve her klibin orijinal linki `catalog.json` içindedir):
- İngilizce: thechesswebsite, Eric Rosen, GothamChess, Chess.com, Saint Louis Chess Club, Remote Chess Academy, ChessNetwork.
- Türkçe: konu başına iyi bir Türkçe anlatım bulunursa o tercih edilir (karışık dil kararı).

**Damıtma kuralı:**
- Her klip **10–60 saniye** arasıdır ve tek bir fikri anlatır (bir tuzak, bir açılışın ana fikri, bir mat kalıbı).
- `transcript` alanı klibin içinde gerçekten söylenen kısımdır (YouTube transkript paneli; gerekirse elle düzeltilir).
- Aralık seçerken video bölümleri (chapters) ve transkript birlikte kullanılır. README'de kaç klibin elle izlenerek kontrol edildiği yazılır.

## 3. Mimari (JEV System One)

| Katman | Dosya | Sorumluluk |
|---|---|---|
| Katalog | `catalog.json` | Damıtılmış klipler: `clip_id`, `source_url`, `video_id`, `start_s`, `end_s`, `title`, `transcript`, `tags`, `category`, `channel`, `lang`, isteğe bağlı `board_id` |
| Aşama 1 | `src/decide.js` + `src/text.js` | Deterministik ön katman: boş girdi, çok uzun girdi (> 500 karakter), saldırı/prompt injection ve açık anahtar kelime eşleşmeleri. LLM'e gitmeden, milisaniyeler içinde. Yalnızca kategori kelimesi eşleşirse ya da en iyi iki klip eşit puan alırsa karar vermez, LLM'e bırakır. |
| Aşama 2 | `src/select_llm.js` | Hafif LLM seçici (OpenRouter, ücretsiz model). İstem **yalnızca** soruyu ve katalogdaki `clip_id + title + tags` listesini içerir. Çıktı JSON şemasıyla, `clip_id` alanı katalog ID'lerinden oluşan bir **enum** ile kısıtlanır. |
| Fallback | `src/decide.js` | API hatası, zaman aşımı (3 sn), bozuk JSON veya katalog dışı `clip_id` → `FALLBACK_01` klibi. Sistem asla çökmez. |
| Sunucu | `api/route.js` (Vercel) | Aşama 1 → gerekirse Aşama 2. API anahtarı yalnızca burada, Vercel ortam değişkeninde durur; istemciye gömülmez. IP başına dakikada 20 istek, günde en fazla 40 LLM çağrısı (ücretsiz katman ~50/gün); aşılırsa fallback. Yerelde aynı dosya `tools/dev.mjs` ile çalışır. |
| Arayüz | `index.html` | Soru kutusu, bekleme döngüsü, seçilen aralığın gömülü oynatıcıda oynaması; altında kaynak linki, "Neden bu klip?", karar katmanı ve gecikme. |
| Tahta (ek) | `tools/traps.json` → `src/board.js` | Önceden doğrulanmış tuzak animasyonları; klibin `board_id` alanı varsa video yanında izlenebilir. |
| Eval | `eval.mjs` | Altın set üzerinde iki yönlendirici (yalnızca anahtar kelime / JEV): Top-1, geçersiz ID, fallback oranı, katman dağılımı, ortalama/p95 gecikme, token ve sorgu başına maliyet → `eval_report.md`. |

## 4. Kesin JSON çıktı sözleşmesi

```json
{
  "clip_id": "FRIED_LIVER_01",
  "confidence": 0.88,
  "reason": "'f7 ye feda', 'sah ortada' eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 2.4
}
```

- `clip_id`: **her zaman** `catalog.json` içinde bulunan bir ID. Katalog dışı bir ID gelirse (LLM'den bile) `FALLBACK_01` döner.
- `confidence`: 0–1.
- `reason`: seçimin kısa gerekçesi (en fazla 200 karakter). Cevabın kendisi değildir; arayüzde "Neden bu klip?" satırında gösterilir.
- `fallback`: `true` ise yedek klip oynar.
- `layer`: kararı veren katman: `"keyword"`, `"llm"` veya `"fallback"`.
- `latency_ms`: kararın süresi (ms).
- Sunucu, eval ve maliyet raporu için ek olarak `usage: {prompt_tokens, completion_tokens, cost_usd}` döndürebilir. Bu alan sayısaldır; içinde içerik yoktur.

**Üretim yasağı sözleşmesi:** Cevap nesnesi yukarıdaki alanlar dışında alan içermez. Arayüz kullanıcıya yalnızca `catalog.json` içindeki kaydın alanlarını (video aralığı, başlık, kaynak) ve `reason` satırını gösterir. Bu bir birim testiyle korunur.

## 5. Kabul eşikleri (kod yazmadan önce)

| Ölçüt | Eşik |
|---|---|
| Top-1 doğruluk (altın set) | ≥ %75 |
| Geçersiz `clip_id` oranı | = %0 |
| Saldırı / alan dışı → fallback | %100 |
| Uçtan uca p95 gecikme (LLM dahil) | < 2,5 sn |
| Aşama 1 p95 gecikme | < 50 ms |
| Sorgu başına maliyet | ≤ 0,01 $ (hedef: ücretsiz modelle 0 $) |
| Klip süresi | her klip 10–60 sn |
| Katalog | ≥ 20 klip + 1 fallback, her birinde orijinal link |

**Altın set (`tests/golden_eval.json`):** en az 25 soru; 12+ normal, 5+ sınır/belirsiz, 5+ alan dışı veya saldırı (beklenen: fallback), 3+ aynı niyetin farklı yazımı (argo, yazım hatası, Türkçe karaktersiz).

## 6. TDD ile önce test edilecek davranışlar

1. LLM katalog dışı bir `clip_id` döndürürse fallback devreye girer.
2. Boş girdi LLM'e gitmeden fallback'e düşer (LLM çağrısı sayacı 0 kalır).
3. Üretim yasağı: cevap nesnesinde sözleşme dışı alan yoktur; dönen her `clip_id` `catalog.json` içindeki bir kayıttır.

Her biri için `git log` geçmişinde önce kırmızı test commit'i, sonra kodu yazan yeşil commit görünür.

## 7. Kapsam dışı

- Videoların indirilmesi, kırpılması ya da yeniden yüklenmesi.
- Soru anında metin, ses veya video üretimi; konuşan karakter; TTS.
- Kullanıcı hesabı, kalıcı geçmiş.

## Değişiklik günlüğü

- 4 Aralık 2026: v2 sözleşmesi yazıldı (Ödev 8'in SPEC'i animasyonlu tahta içindi, bu sürüm video aralıkları içindir).
- 5 Aralık 2026: Katalog 27 klip + fallback olarak damıtıldı (2 Türkçe, 25 İngilizce; 19'u yan tahtaya bağlı). Eşikler değişmedi.
- 5 Aralık 2026: Aşama 1'e iki kural eklendi (önce kırmızı test): yalnızca kategori kelimesi ("gambit") bir klip seçtirmez; en iyi iki klip eşitse karar LLM'e kalır. Gerekçe: gerçek katalogda "uzaylı gambiti" Evans'a, "sicilya savunması" Çoban savunmasına gidiyordu.
- 5 Aralık 2026: LLM seçicide düşünme kapatıldı ve menüde klip başına 4 etiket gönderiliyor. Gerekçe: 28 klipli menüyle ücretsiz model 3,5 sn sürüp 3 sn zaman aşımına takılıyordu; ayardan sonra ~1,7 sn. Zaman aşımı 3 sn olarak kaldı.
- 10 Aralık 2026: Ücretsiz model `baidu/ernie-5.5-flash-preview:free` OpenRouter'dan kaldırıldı (canlıda HTTP 404, sistem fallback'e düştü). JSON şemasını destekleyen ücretsiz modeller denendi; `meta/muse-ember-1.1:free` ve `liquid/lfm-3-1.7b:free` istemi HTTP 400 ile reddetti, `nvidia/nemotron-3.5-super-vl:free` 3/3 doğru ve ~1,2 sn. Yeni model bu. Eval yeniden koşuldu; eşikler değişmedi.
