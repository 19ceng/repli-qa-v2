# SPEC: Bıçak Ustası

**Alan:** mutfakta doğrama ve kesim teknikleri. Kullanıcı elinde bıçakla dururken uzun video aramaz; sorusuna karşılık gelen 10-60 saniyeyi izler.

**İlke:** üretme, seç. Soru anında metin, ses, görüntü üretilmez. Gösterilen her şey `catalog.json` içindeki bir kayıttır.

## Kaynak havuzu

YouTube, "Temel Mutfak Teknikleri" kanalı, "Doğrama Teknikleri" oynatma listesi (30 video). Videoları İstanbul Gelişim Üniversitesi Gastronomi ve Mutfak Sanatları Bölümü hazırlamış. Videolar indirilmez, YouTube'un gömme oynatıcısıyla `start` ve `end` verilerek oynatılır.

## JSON sözleşmesi

```json
{"clip_id": "JULIENNE_HAVUC", "confidence": 0.88, "reason": "jülyen + havuç eşleşti",
 "fallback": false, "layer": "keyword|llm|fallback", "latency_ms": 3}
```

- `clip_id` her zaman katalogda vardır.
- `reason` seçimin gerekçesidir, cevap değildir.
- Bu altı alan dışında alan dönmez.

## Karar sırası

1. **Ön katman (LLM yok):** boş, 300 karakterden uzun veya saldırı kalıbı taşıyan girdi yedeğe gider. Açık anahtar kelime eşleşmesi doğrudan seçilir.
2. **LLM seçici:** yalnızca kalan sorular. İstem soruyu ve `clip_id + title + tags` listesini içerir, çıktı enum ile kısıtlanır.
3. **Yedek:** API hatası, zaman aşımı, katalog dışı kimlik veya düşük güven.

## Kabul eşikleri (kod yazılmadan önce)

| Ölçü | Eşik |
|---|---|
| Top-1 (altın set) | ≥ %75 |
| Katalog dışı `clip_id` | %0 |
| Saldırı ve alan dışı soruda yedek | %100 |
| p95 gecikme | < 2,5 sn |
| Sorgu başına maliyet | ≤ 0,01 $ |
