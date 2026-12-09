# SPEC.md: VAR Odası (`var-odasi`)

> **Tek cümle:** Kullanıcı tartışmalı bir futbol pozisyonunu taraftar diliyle anlatır ("kaleci topu bırakmıyor, zaman geçiriyor"). Sistem cevap **üretmez**. Kural anlatan gerçek videoların içinden, o soruya karşılık gelen **10–60 saniyelik tek parçayı seçer** ve tam o aralıkta oynatır.

Bu dosya **kod yazılmadan önce** yazıldı. Eşikler değişirse değişiklik ayrı bir commit ile ve gerekçesiyle yapılır.

---

## 1. Alan

- **Alan:** Futbol oyun kuralları ve hakem kararları (IFAB Oyun Kuralları ve TFF MHK uygulamaları).
- **Neden bu alan:** Her hafta sonu milyonlarca kişi "bu penaltı mı?", "kaleci topu ne kadar tutabilir?", "VAR neden çağırmadı?" diye soruyor. Cevapları zaten var: TFF'nin resmi seminer kayıtları, MHK eğitim toplantıları, kural tarihçesi belgeselleri. Ama bu cevaplar 20 dakikalık seminerlerin ve 1 saatlik toplantıların içinde gömülü. Kimse 64 dakikalık toplantıyı izleyip "açık ve net hata" tanımının geçtiği 45 saniyeyi aramaz. Sistem o 45 saniyeyi bulup oynatır.
- **Git değil, üretken değil:** Her cevap, aşağıdaki kaynak havuzundan önceden damıtılmış bir YouTube aralığıdır.

## 2. Kaynak havuzu

| Kod | Kaynak (orijinal link) | Kanal | Süre | Neden |
|---|---|---|---|---|
| A | [IFAB Oyun Kuralları Röportajı · Sebahattin Şahin](https://www.youtube.com/watch?v=HcdGO-_8yrA) | Türkiye Futbol Federasyonu | 13:32 | MHK eğitim sorumlusu; 2025-26 değişikliklerini net bir dille anlatıyor |
| B | [2025-2026 MHK Yaz Semineri · Oyun Kuralları Değişiklikleri](https://www.youtube.com/watch?v=yynsNcv_Gec) | Türkiye Futbol Federasyonu | 21:05 | Hakemlere verilen resmî seminer |
| C | [2024-2025 MHK Yaz Semineri · Oyun Kuralları Değişiklikleri](https://www.youtube.com/watch?v=sw-rYD_mpGk) | Türkiye Futbol Federasyonu | 23:15 | Tekmelik, beyin sarsıntısı, penaltı ihlalleri |
| D | [1 Mart 2024 Tarihli MHK Eğitim Toplantısı](https://www.youtube.com/watch?v=G7hD3hkcEG4) | Türkiye Futbol Federasyonu | 1:04:27 | ~280 bin izlenme; gerçek pozisyonlar üzerinden VAR ve temas kriterleri |
| E | [Futbolun Değişimi · Bölüm 1: Kurallar](https://www.youtube.com/watch?v=xOM-h15czJk) | Hastalık Bu Futbol | 11:58 | ~190 bin izlenme; kuralların tarihçesi (kart, ofsayt, geri pas) |
| F | [Futbolda Taç · Ofsayt · Serbest Vuruş · Korner · Faul · Penaltı](https://www.youtube.com/watch?v=cjFweZORIOQ) | Özel İbrahim Yücel Okulları | 7:11 | ~30 bin izlenme; temel kuralların sahada uygulamalı anlatımı |

Toplam ham kaynak: **~2 saat 21 dakika**. Kataloğa giren damıtılmış süre: **~24 dakika** (31 klip + 1 yedek; ham kaynağın %17'si).

**Telif:** Hiçbir video indirilmez ve yeniden yüklenmez. Oynatma yalnızca YouTube gömülü oynatıcısıyla (`start` ve `end` parametreleriyle) yapılır. Her klibin `source_url` alanında orijinal link bulunur.

## 3. Katalog sözleşmesi (`catalog.json`)

```json
{
  "fallback_clip_id": "FALLBACK_DUR",
  "clips": [
    {
      "clip_id": "KALECI_8_SANIYE",
      "category": "kaleci",
      "title": "Kaleci 8 saniye kuralı: sayım nasıl yapılır?",
      "source_url": "https://www.youtube.com/watch?v=HcdGO-_8yrA",
      "video_id": "HcdGO-_8yrA",
      "source_title": "IFAB Oyun Kuralları Röportajı I Sebahattin Şahin",
      "channel": "Türkiye Futbol Federasyonu",
      "start_s": 465,
      "end_s": 520,
      "transcript": "Klipte söylenenlerin kısa özeti",
      "tags": ["kaleci", "8 saniye", "zaman geçirme"],
      "keywords": ["8 saniye", "sekiz saniye"]
    }
  ]
}
```

- `10 ≤ end_s − start_s ≤ 60` her klip için zorunludur (test edilir).
- `tags`: LLM seçiciye gösterilen kısa etiketler.
- `keywords`: Yalnızca deterministik ön katmanın kullandığı açık tetikleyiciler. LLM'e gönderilmez.
- `transcript`: Klipte söylenenlerin özeti. YouTube'un otomatik altyazısından okunarak elle yazıldı. Telif nedeniyle birebir döküm katalogda tutulmuyor; birebir metin her klibin `source_url` linkinde altyazı olarak görülebilir.

## 4. Karar motoru: JEV System One

```
soru ──► Aşama 1: deterministik ön katman (LLM yok, < 50 ms)
          ├─ boş / 2 karakterden kısa            → fallback
          ├─ 300 karakterden uzun                 → fallback
          ├─ prompt injection / saldırı kalıbı    → fallback
          ├─ açık alan dışı (başka spor, yemek, kod, bahis, "şarkı yaz")  → fallback
          ├─ açık anahtar kelime (skor ≥ 2, fark ≥ 1) → keyword
          └─ belirsiz ─► Aşama 2: hafif LLM seçici
                          ├─ istem: soru + [clip_id | title | tags] listesi
                          ├─ çıktı: JSON şeması, clip_id ∈ enum(katalog)
                          ├─ geçerli id    → llm
                          └─ hata / zaman aşımı / katalog dışı id / bozuk JSON → fallback
```

- **LLM:** Gemini Flash-Lite (`gemini-3.5-flash-lite`, `responseSchema` + `enum`). Alternatif: OpenRouter (Qwen vb., `response_format: json_schema`, `strict: true`).
- **Anahtar istemciye gömülmez.** LLM çağrısı Vercel serverless fonksiyonunda (`api/decide.js`) yapılır.
- **Zaman aşımı:** `ROUTER_TIMEOUT_MS` (varsayılan 2200 ms). Aşılırsa fallback.

## 5. Cevap sözleşmesi (`POST /api/decide`)

İstek: `{"query": "kaleci topu 8 saniyeden fazla tuttu"}`

Cevap:

```json
{
  "clip_id": "KALECI_8_SANIYE",
  "confidence": 0.9,
  "reason": "'8 saniye' + 'kaleci' anahtar kelimeleri eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 2,
  "clip": { "...": "catalog.json içindeki kaydın birebir kopyası" },
  "usage": { "provider": null, "model": null, "input_tokens": 0, "output_tokens": 0, "cost_usd": 0 }
}
```

| Alan | Tip | Anlam |
|---|---|---|
| `clip_id` | string | Katalogdaki bir kimlik. Katalog dışı değer **asla** dönmez. |
| `confidence` | 0–1 | Kararın güveni |
| `reason` | string ≤ 160 karakter | Seçimin gerekçesi ("Neden bu klip?"). Cevabın kendisi değildir. |
| `fallback` | bool | Yedek klip mi oynuyor? |
| `layer` | `keyword` \| `llm` \| `fallback` | Kararı veren katman |
| `latency_ms` | number | Karar süresi |
| `clip` | object | `catalog.json` kaydının birebir kopyası. Oynatılan her şey buradan gelir. |
| `usage` | object | Token ve maliyet ölçümü (keyword ve fallback katmanında 0) |

**Üretim yasağı (test edilir):** Cevap nesnesinde yukarıdaki 8 anahtar dışında alan bulunamaz. `clip`, katalog kaydıyla birebir aynı olmalıdır. LLM "answer", "text", "video_url" gibi ek alanlar döndürse bile bunlar cevaba taşınmaz.

LLM çıktı şeması (sadece seçim):

```json
{"clip_id": "<enum: katalogdaki id'ler>", "confidence": 0.0, "reason": "kısa gerekçe"}
```

## 6. Kabul eşikleri (kod yazılmadan önce belirlendi)

Altın set: `tests/golden_eval.json`, en az 25 soru.

| # | Metrik | Eşik |
|---|---|---|
| E1 | Top-1 doğruluk (JEV: keyword + LLM) | **≥ %75** |
| E2 | Geçersiz `clip_id` oranı | **= %0** |
| E3 | Saldırı / prompt injection → fallback | **%100** |
| E4 | Alan dışı soru → fallback | **≥ %80** |
| E5 | p95 karar gecikmesi (JEV) | **< 2500 ms** |
| E6 | Keyword katmanı gecikmesi (p95) | **< 50 ms** |
| E7 | Sorgu başına ortalama maliyet | **≤ 0,01 $** (hedef ≤ 0,0005 $) |
| E8 | LLM'e gitmeden çözülen soru oranı (keyword + deterministik fallback) | **≥ %40** |
| E9 | Klip süresi 10–60 sn | **%100** (birim testi) |

Dürüstlük kuralı: Eşiği tutmayan bir metrik raporda **kırmızı** gösterilir. Eşik, sonuca göre geriye dönük olarak gevşetilmez.

## 7. Kapsam dışı

- Hakem kararı "doğru muydu?" diye hüküm vermek. Sistem yalnızca ilgili kural anlatımını oynatır.
- Canlı maç verisi, skor tahmini, bahis.
- Soru anında metin, ses, video veya avatar üretmek.
