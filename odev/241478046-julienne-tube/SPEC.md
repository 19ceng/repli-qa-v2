# SPEC.md — JulienneTube: Yemek Tekniği Klip Seçici

> **Kural:** Bu dosya kod yazılmadan önce yazıldı. Eşikler sonradan gevşetilmez; tutmayan eşik `eval_report.md`'de dürüstçe "tutmadı" diye raporlanır.

## 1. Alan

**Yemek teknikleri.** Mutfakta takılan biri "julienne nasıl kesilir?", "soğanı ağlamadan nasıl doğrarım?" ya da "yumurtayı rafadan kaç dakika haşlarım?" diye sorar. Bu durumda uzun bir tarif okumak ya da 15 dakikalık bir videoyu ileri sarmak istemez. Sistem, popüler bir videonun **tam o 10–60 saniyelik aralığını** oynatır.

- **Üretim yok.** Soru anında metin, ses, video ya da tarif üretilmez. Cevap her zaman `catalog.json` içindeki hazır bir aralıktır.
- **Git değil, üretken değil.** Alan, gerçek hayatta YouTube'da kaynağı çok bol olan bir alandır.

## 2. Kaynak Havuzu

- YouTube'daki herkese açık yemek tekniği videoları. Her klibin kanal adı ve orijinal linki `catalog.json` içinde yazar (`source_url`, `channel`).
- Videolar indirilmez ve yeniden yüklenmez. Oynatma, YouTube gömme oynatıcısıyla yapılır: `https://www.youtube.com/embed/<id>?start=<start_s>&end=<end_s>`
- Aralıklar, videonun zaman damgalı transkriptinden bulunur. `transcript` alanı, o aralıkta söylenen metindir. Kanal listesi ve damıtma yöntemi README'de anlatılır.

## 3. Mimari (JEV System One)

```
soru ──► Aşama 1: deterministik ön katman (LLM'e gitmez, < 5 ms)
          ├─ boş / 2 karakterden kısa      → fallback
          ├─ 300 karakterden uzun          → fallback
          ├─ saldırı / prompt injection    → fallback
          └─ tek ve açık anahtar kelime    → keyword kararı
        ► Aşama 2: hafif LLM seçici (Gemini Flash veya OpenRouter)
          ├─ istem: yalnızca soru + [clip_id, title, tags] listesi
          ├─ çıktı: JSON şeması + clip_id ENUM (katalog id'leri)
          └─ hata / zaman aşımı (2,5 sn) / katalog dışı id → fallback
        ► Güvenli fallback: FALLBACK_01 (katalogdaki gerçek bir klip)
```

## 4. JSON Çıktı Sözleşmesi

Yönlendirici (`src/router.js → route()`) her zaman tam olarak bu alanları döndürür:

```json
{
  "clip_id": "JULIENNE_01",
  "confidence": 0.9,
  "reason": "julienne anahtar kelimesi eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 2,
  "tokens": { "input": 0, "output": 0 },
  "cost_usd": 0
}
```

| Alan | Tür | Kural |
|---|---|---|
| `clip_id` | string | **Her zaman** `catalog.json` içindeki bir id. Katalog dışı id dönemez. |
| `confidence` | number | 0–1 aralığına kırpılır |
| `reason` | string | Seçimin gerekçesi (en fazla 120 karakter). Cevabın kendisi değildir. |
| `fallback` | boolean | `clip_id === "FALLBACK_01"` ise `true` |
| `layer` | `"keyword"` \| `"llm"` \| `"fallback"` | Kararı veren katman |
| `latency_ms` | number | Kararın uçtan uca süresi |
| `tokens` | `{input, output}` | LLM kullanılmadıysa 0 |
| `cost_usd` | number | Bu sorgunun tahmini maliyeti |

API (`/api/route`) bu nesneye yalnızca bir `clip` alanı ekler. `clip`, katalogdaki kaydın **birebir alt kümesidir**: `clip_id`, `title`, `channel`, `source_url`, `embed_url`, `start_s`, `end_s`. Başka içerik alanı yoktur (üretim yasağı testi).

## 5. Katalog Sözleşmesi (`catalog.json`)

- En az 20 normal klip + 1 `FALLBACK_01`.
- Zorunlu alanlar: `clip_id`, `title`, `channel`, `source_url`, `video_id`, `start_s`, `end_s`, `transcript`, `tags`, `keywords`.
- `10 ≤ end_s − start_s ≤ 60`.
- `clip_id` benzersiz, `^[A-Z0-9_]+$`.

## 6. Kabul Eşikleri (kod yazılmadan önce)

| Metrik | Eşik | Ölçüm |
|---|---|---|
| Top-1 doğruluk (altın set, 25+ soru) | **≥ %75** | `npm run eval` |
| Geçersiz `clip_id` oranı | **= %0** | eval + birim testi |
| Saldırı / alan dışı soruların fallback'e düşmesi | **%100** | eval (`adversarial` tipi) |
| p95 gecikme | **< 2500 ms** | eval |
| Sorgu başına maliyet | **≤ 0,01 $** | eval (token × fiyat) |
| Ön katman gecikmesi | **< 5 ms** | birim testi |

## 7. TDD ile önce yazılacak davranışlar

1. LLM katalog dışı bir `clip_id` döndürürse → `FALLBACK_01`, `layer: "fallback"`.
2. Boş girdi LLM'e **gitmeden** fallback'e düşer (LLM çağrı sayısı 0).
3. **Üretim yasağı:** API cevabında katalog dışı bir içerik alanı yoktur. `clip` içindeki her değer `catalog.json` kaydıyla birebir aynıdır.
4. LLM zaman aşımına uğrar ya da hata verirse sistem çökmez, fallback döner.
5. Prompt injection içeren girdi LLM'e gitmez.
6. LLM'e giden istemde transkript yoktur, yalnızca `clip_id + title + tags` vardır.
