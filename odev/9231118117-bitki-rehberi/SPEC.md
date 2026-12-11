# Bitki Rehberi — Karar Sözleşmesi

## Alan ve kaynak havuzu
Evde bitki bakımı: sulama, ışık, sararma, saksı değişimi, kök sağlığı, budama ve zararlılar. Katalog, Epic Gardening'in açık YouTube eğitim videolarından seçilmiş 10–60 saniyelik, gömülü oynatılacak aralıklardan oluşur; dosya indirilmez veya yeniden yüklenmez.

## Yanıt sözleşmesi
```json
{"clip_id":"SARARMA_01","confidence":0.91,"reason":"sarı + yaprak etiketi eşleşti","fallback":false,"layer":"keyword","latency_ms":4.2}
```
`clip_id` yalnızca `catalog.json` içindeki değerlerden biridir. `reason` seçim gerekçesidir, bakım cevabı değildir.

## Kod öncesi kabul eşikleri
- Top-1 ≥ %75; geçersiz `clip_id` oranı = %0.
- Prompt injection ve boş girdi → %100 fallback.
- p95 gecikme < 2500 ms; sorgu maliyeti ≤ $0.01.
- Kullanıcıya sunulan video/metin yalnız katalog kaydından gelir.
