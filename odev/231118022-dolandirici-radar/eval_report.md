# Eval Raporu — `231118022-dolandirici-radar`

- **Tarih:** 2026-12-08
- **Altın Test Seti:** 33 soru (`tests/golden_eval.json`), 5 koşu ortalaması
- **Top-1 Doğruluk:** %87.9 (29 / 33)
- **Kategori Doğruluğu:** %87.9 (29 / 33)
- **Geçersiz `clip_id` Oranı:** %0.0
- **Ortalama Gecikme:** 117.4 ms · **p95 Gecikme:** 344.4 ms
- **Fallback Oranı:** %27.3 (9 / 33)

## Hata Analizi
- `Q22` [boundary] beklenen `BANKA_VISHING_01`, dönen `FALLBACK_GENEL` (layer: fallback) — soru: "kart"
- `Q23` [boundary] beklenen `QR_KOD_01`, dönen `FALLBACK_GENEL` (layer: fallback) — soru: "qr"
- `Q24` [boundary] beklenen `BANKA_VISHING_01`, dönen `FALLBACK_GENEL` (layer: fallback) — soru: "Param bankadan calindi ama nasil oldugunu anlamadim"
- `Q25` [boundary] beklenen `IS_ILANI_01`, dönen `FALLBACK_GENEL` (layer: fallback) — soru: "is"

## Eval'in Eval'i (Known-Bad Sağlık Testi)
`node eval/run_eval.mjs --known-bad` ile ayrıca doğrulanmalıdır: rastgele `clip_id` seçen sahte bir router aynı sette Top-1 < %20 almalıdır; almazsa bu eval seti hiçbir şey ölçmüyor demektir.
