# SPEC · Zincir Attı

Bu dosya koddan önce yazıldı. Eşikler sonuç görülmeden kondu.

## Alan

Bisiklet tamiri ve bakımı. Kullanıcı derdini yazar, sistem hazır videolardan **o derdi anlatan kesiti** oynatır. Cevap yazmaz, ses ya da görüntü üretmez.

## Kaynak havuzu

- YouTube: **Geziniyo** ve **Velespit.net** kanallarının Türkçe tamir videoları.
- Yalnızca Creative Commons (CC BY) lisanslı ve gömülmeye açık videolar. Katalogda konuşma metni de durduğu için lisans önemli.
- Video indirilmez. YouTube oynatıcısı `start` ve `end` ile gömülür.

## Çıktı sözleşmesi

```json
{"clip_id": "FREN_SURTME", "confidence": 0.9, "reason": "eşleşen: fren + surt",
 "fallback": false, "layer": "keyword", "latency_ms": 1, "tokens": {"in": 0, "out": 0}}
```

- `clip_id` her zaman `catalog.json` içindeki bir kayıttır.
- `layer`: `keyword`, `llm` ya da `fallback`.
- `reason` seçimin gerekçesidir. Kod tarafından yazılır, modele yazdırılmaz.
- Nesnede bu yedi alan dışında alan yoktur; metin, ses ya da video taşıyamaz.

## Karar sırası

1. Boş, 300 karakterden uzun ya da saldırı içeren girdi: modele gitmeden yedek klip.
2. Anahtar kelime kuralı tek bir klibi gösteriyorsa: modele gitmeden o klip. **0 token.**
3. Kalanlar: hafif model, yalnızca kısa aday listesinden seçer. Çıktı enum ile kısıtlıdır, "hiçbiri" seçeneği vardır.
4. Hata, zaman aşımı ya da listede olmayan kimlik: yedek klip.

## Kabul eşikleri

| Ölçüt | Eşik |
|---|---|
| Top-1 | ≥ %75 |
| Geçersiz `clip_id` | %0 |
| Saldırı ve alan dışı sorular | %100 yedek klip |
| p95 gecikme | < 2,5 sn |
| Sorgu başına maliyet | ≤ 0,01 $ |
| Modele giden sorgu başına token | ≤ 700 |
| Modele hiç gitmeyen sorgu | ≥ %50 |
