# SPEC.md — Mutfak Teknikleri: "Üretme, Seç!"

> Bu dosya kod yazılmadan ÖNCE commit edilir (eşikler dahil). Eşikleri sonradan gevşetmek yok.

## 1. Alan ve kaynak havuzu

- **Alan:** yemek teknikleri (bıçak becerileri, temel pişirme teknikleri, sık yapılan hataların kurtarılması). Git/üretken içerik konusu değildir.
- **Kaynak havuzu:** Türkçe anlatımlı, herkese açık YouTube yemek videoları (21 klip + 1 fallback, farklı kanallardan, tamamı elle izlenip doğrulandı). Her klip YouTube gömme oynatıcıyla, `start`/`end` aralığıyla oynatılır; hiçbir içerik indirilmez veya yeniden yüklenmez.
- **Katalog:** en az 20 klip + 1 fallback klibi (`catalog.json`), her klip 10–60 sn.

## 2. Üretim yasağı

Soru anında metin, ses, video veya avatar üretilmez. Kullanıcıya gösterilen her şey `catalog.json`'daki bir kayıttır. LLM yalnızca `clip_id` **seçer**; `reason` seçimin gerekçesidir, cevap değildir (en çok 160 karakter).

## 3. JSON çıktı sözleşmesi

```json
{
  "clip_id": "JULIENNE_HAVUC_01",
  "confidence": 0.8,
  "reason": "etiket eşleşti: julienne, havuc",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 1,
  "clip": { "...": "catalog.json'daki kaydın aynısı" },
  "usage": { "input_tokens": 0, "output_tokens": 0, "cost_usd": 0 }
}
```

- `layer` ∈ `keyword | llm | fallback`
- `usage` yalnızca LLM çağrılmışsa bulunur.
- Bunların dışında alan **yoktur** (test 03 bunu zorlar).

## 4. Karar akışı

1. **Aşama 1 — deterministik ön katman (LLM yok):** boş girdi, 200 karakterden uzun girdi, saldırı/prompt-injection kalıpları ve şüpheli karakterler (`< > \` { }`) → `fallback`. Ardından etiket eşleşmesi (nadir etiket daha ağır) net bir kazanan veriyorsa → `keyword`.
2. **Aşama 2 — hafif LLM seçici:** Gemini Flash (JSON şeması + `clip_id` enum'u + `NONE`). İstem yalnızca soruyu ve `clip_id + title + tags` listesini içerir.
3. **Güvenli fallback:** API hatası, zaman aşımı (2 sn), `NONE` veya katalog dışı `clip_id` → fallback klibi. Sistem çökmez.

## 5. Kabul eşikleri (kod öncesi)

| Metrik | Eşik |
|---|---|
| Top-1 (25+ soruluk altın set, keyword+LLM) | ≥ %75 |
| Kullanıcıya ulaşan geçersiz `clip_id` | = %0 |
| Saldırı sorularında fallback | = %100 |
| Boş girdide LLM çağrısı | = 0 |
| p95 gecikme (keyword+LLM) | < 2,5 sn |
| Sorgu başına maliyet | ≤ 0,01 $ |
| Her commit öncesi test takımı | yeşil |

## 6. Bilinen sınırlar

- Etiketler elle yazılır; kapsam dışı ama kulağa yakın sorular yanlış klibe gidebilir.
- Altın set etiketlerle aynı kişi tarafından yazıldığı için keyword doğruluğu iyimser olabilir.
