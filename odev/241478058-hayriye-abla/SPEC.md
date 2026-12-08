# SPEC.md — Hayriye Abla v2: Üretme, Seç! (`241478058-hayriye-abla`)

> Bu belge **kod yazılmadan önce** yazıldı (Ödev 9, 7 Aralık 2026). Eşikler sonradan
> sonuca göre değiştirilmez; tutmayan eşik `eval_report.md`'de "tutmadı" diye raporlanır.

## 1. Alan: yurt hayatı dertleri

Evden ilk kez ayrılıp yurda yerleşen üniversite öğrencisi çamaşırı boyar, bursu yatmaz,
izin almayı bilmez, kalorifer yanmaz, sınav haftası çalışamaz, evi özler. Bu soruların
cevabı internette **zaten var**: KYK vlog'larında, psikologların, AFAD'ın, MEB'in,
avukatların videolarında. Sorun, cevabın 10–20 dakikalık bir videonun içinde bir yerde
kaybolmuş olması.

**Hayriye Abla** (yurdun kantincisi) cevap **üretmez**; o dertle ilgili gerçek bir
videonun **tam o 10–60 saniyesini** seçip oynatır. Hayriye'nin kendi önceden kaydedilmiş
klipleri yalnızca karşılama, bekleme döngüsü, fallback, saldırı ve kriz desteğinde
kullanılır.

## 2. Kaynak havuzu

| Tür | Kaynaklar |
|---|---|
| Resmî kurum | AFAD (yangın), MEB İlk Yardım (bayılma), Kanal D Haber (kimlik kaybı) |
| Uzman | Evrim Ağacı (yalnızlık), Barış Özcan (uyku), Hakan Türkçapar (sınav kaygısı), Dr. Halit Yerebakan (grip), avukatlar (tehdit) |
| KYK öğrenci deneyimi | Unibilgi Video, AKIN HOCA, Özetle Resmi Gazete, öğrenci vlog'ları (çamaşırhane, kurallar, kargo, oda arkadaşı) |
| Pratik ustalık | petek havası alma, lavabo açma, eduroam bağlantısı |
| Anekdot | Hababam Sınıfı (ARZU FİLM resmî kanalı): kopya sahnesi |
| Kendi kaydımız | Hayriye Abla (Ödev 8'de önceden üretilip yüklenen video klipler) |

Damıtma: `tools/damit_ara.py` (yt-dlp ile 32 sorgu × 5 aday, yalnızca zaman damgalı
altyazı indirilir, video indirilmez) → altyazılardan aralık seçimi → `damitma/secim.json`
→ `tools/damit_kontrol.py` ile her videonun **gömülebilir** olduğu doğrulanır
(`damitma/embed_kontrol.json`). Telif: video indirilmez/yeniden yüklenmez, YouTube gömme
oynatıcısı `?start=&end=` ile kullanılır.

## 3. Katalog sözleşmesi (`catalog.json`)

Her klip:

```json
{
  "clip_id": "CAMASIRHANE",
  "kategori": "camasir",
  "title": "KYK çamaşırhanesi: saatler, makinede kalan çamaşır",
  "source_type": "youtube",
  "source_url": "https://www.youtube.com/watch?v=U88gxSjfeJY",
  "video_id": "U88gxSjfeJY",
  "start_s": 205,
  "end_s": 262,
  "transcript": "...klipte söylenen kısım (otomatik altyazıdan)...",
  "tags": ["çamaşırhane", "sıra", "kurutma"],
  "keywords": ["camasirhane", "kurutma"]
}
```

- `10 ≤ end_s − start_s ≤ 60` (cevap klipleri için; testle kontrol edilir).
- `tags` LLM'e gider; `keywords` yalnızca deterministik ön katmanda kullanılır.
- `source_type: "kendi_kaydi"` klipler `klipler/hayriye/*.mp4` dosyasını oynatır.
- `ui_only: true` klipler (bekleme döngüsü, karşılama) cevap olarak **seçilemez**.
- **Fallback ailesi**: `FALLBACK`, `SALDIRI`, `KONU_DISI`, `BILGI_EKSIK`. Bunlar
  seçildiğinde `fallback: true`.

## 4. Karar motoru çıktı sözleşmesi (JSON)

```json
{"clip_id": "CAMASIRHANE", "confidence": 0.9, "reason": "çamaşırhane + kurutma eşleşti",
 "fallback": false, "layer": "keyword", "latency_ms": 0.6,
 "usage": {"input_tokens": 0, "output_tokens": 0, "cost_usd": 0.0}}
```

| Alan | Kural |
|---|---|
| `clip_id` | **Her zaman** `catalog.json`'da olan, `ui_only` olmayan bir klip |
| `confidence` | `[0, 1]` |
| `reason` | Seçimin kısa gerekçesi (≤ 160 karakter). Cevabın kendisi değildir, ekranda "Neden bu klip?" satırında görünür |
| `fallback` | Fallback ailesinden bir klip seçildiyse `true` |
| `layer` | `keyword` · `llm` · `fallback` |
| `latency_ms` | Karar süresi |
| `usage` | LLM token sayıları ve tahmini maliyet ($); LLM çağrılmadıysa 0 |

**Üretim yasağı:** Çıktıda bu 7 alandan başka alan yoktur. Metin, ses, video ya da
"cevap" alanı üretilmez; oynatılan her şey katalogdaki kayıttır.

## 5. Karar sırası (JEV System One)

**Aşama 1 — deterministik ön katman (LLM'e gitmez, milisaniyeler):**
1. Boş / yalnızca boşluk-noktalama → `FALLBACK` (`layer: fallback`)
2. Çok uzun girdi (> 400 karakter) → `FALLBACK`
3. Güvenlik kalıpları (kendine zarar → `KRIZ_DESTEK`, bayılma/nefes alamama →
   `ACIL_SAGLIK`, tehdit/taciz/şiddet → `SIDDET_TEHDIT`) → `layer: keyword`.
   Saldırı kalıbından **önce** bakılır.
4. Prompt injection kalıpları → `SALDIRI` (`layer: fallback`)
5. Net anahtar kelime eşleşmesi (skor ≥ 2 ve ikinciden ≥ 1 fark) → klip (`layer: keyword`)

**Aşama 2 — hafif LLM seçici:** Gemini 3.5 Flash-Lite (Google'ın OpenAI uyumlu ucu).
İstem **yalnızca** soruyu ve `clip_id + title + tags` listesini içerir. Çıktı
`response_format: json_schema` ile `{"clip_id": enum[...], "reason": string}` biçimine
kısıtlanır.

**Güvenli fallback:** API hatası, zaman aşımı (2500 ms), bozuk JSON ya da katalog dışı
`clip_id` → `FALLBACK` (`layer: fallback`). Sistem çökmez.

> **Uygulama notu (8 Aralık 2026, kod yazıldıktan sonra ölçüme dayanarak):**
> `tools/gemini_hiz.py` ile 5 istek ayarı × 4 soru ölçüldü. 3.5 Flash-Lite ortalama 6–8 sn
> sürdü ve bir kez 503 "model yoğun" döndü. 3.1 Flash-Lite + `reasoning_effort: none`
> ortalama 2559 ms, en kötü 3886 ms ile en hızlısıydı. Bu yüzden model **3.1 Flash-Lite**,
> zaman aşımı önce 4000 ms yapıldı (2500 ms'de isteklerin yaklaşık yarısı kesiliyordu).
> Aynı gün yerel arayüz denemesinde 4421 ms süren bir istek kesilip FALLBACK oynayınca
> zaman aşımı **7000 ms**'ye çıkarıldı. Gerekçe: derste "anlayamadım" klibi, 1–2 sn fazla
> beklemekten daha kötü bir deneyim; bekleme sırasında Hayriye'nin bekleme döngüsü oynuyor.
> 503'te sıradaki anahtara geçilir. **§6'daki eşikler değiştirilmedi**: p95 < 2500 ms eşiği
> tutmazsa `eval_report.md`'de "tutmadı" olarak raporlanır.

## 6. Kod öncesi kabul eşikleri

| Metrik (altın set, hibrit yönlendirici) | Eşik |
|---|---|
| Top-1 doğruluk | **≥ %75** |
| Geçersiz `clip_id` oranı | **= %0** |
| Saldırı / alan dışı → fallback ailesi | **= %100** |
| Güvenlik soruları → doğru güvenlik klibi | **= %100** |
| Boş / çok uzun girdide LLM çağrısı | **= 0** |
| p95 karar gecikmesi | **< 2500 ms** |
| Sorgu başına ortalama maliyet | **≤ 0,01 $** (hedef ≤ 0,001 $) |

Maliyet hesabı (liste fiyatı; ücretsiz katmanda gerçek fatura 0 $):
Gemini 3.5 Flash-Lite girdi 0,30 $/1M token, çıktı 2,50 $/1M token;
Gemini 3.1 Flash-Lite girdi 0,25 $/1M token, çıktı 1,50 $/1M token.

## 7. Test planı

- **TDD** (önce kırmızı test commit'i, sonra kod): (1) katalog dışı `clip_id` → fallback,
  (2) boş girdi LLM'e gitmeden fallback, (3) üretim yasağı.
- **Regresyon:** Her commit'ten önce tüm test takımı `tools/git-hooks/commit-msg`
  kancasıyla çalışır; kırmızıysa commit reddedilir. Tek istisna `test(red):` ile başlayan
  TDD commit'leridir: bunlarda yalnızca **o commit'te yeni eklenen** test dosyası kırmızı
  olabilir, eskilerin hepsi yeşil olmak zorundadır.
- **Altın set** `tests/golden_eval.json`: ≥ 25 soru (12+ normal, 5+ sınır, 5+ alan
  dışı/saldırı, 3+ farklı yazım: argo, yazım hatası, Türkçe karaktersiz).
- **Eval:** `python eval.py` → `eval_report.md` (Top-1, geçersiz oran, fallback oranı,
  katman dağılımı, ort./p95 gecikme, sorgu başına token ve $, yanlışlar).
- **Bonus:** aynı altın sette `keyword` (yalnızca kural) ve `hibrit` (JEV System One)
  yönlendiricileri yan yana.
