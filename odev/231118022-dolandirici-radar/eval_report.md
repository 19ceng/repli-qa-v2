# Eval Raporu — `231118022-dolandirici-radar`

- **Tarih:** 2026-12-09
- **Altın Test Seti:** 34 soru (`tests/golden_eval.json`), 5 koşu ortalaması
- **Top-1 Doğruluk:** %90.0 (31 / 34)
- **Kategori Doğruluğu:** %90.0 (31 / 34)
- **Geçersiz `clip_id` Oranı:** %0.0
- **Ortalama Gecikme:** 187.5 ms · **p95 Gecikme:** 1682.4 ms
- **Fallback Oranı:** %22.9 (8 / 34)

## Hata Analizi
- `Q22` [boundary] beklenen `BANKA_VISHING_01`, dönen `FALLBACK_GENEL` (layer: fallback) — soru: "kart"
- `Q23` [boundary] beklenen `QR_KOD_01`, dönen `FALLBACK_GENEL` (layer: fallback) — soru: "qr"
- `Q24` [boundary] beklenen `BANKA_VISHING_01`, dönen `FALLBACK_GENEL` (layer: fallback) — soru: "Param bankadan calindi ama nasil oldugunu anlamadim"
- `Q25` [boundary] beklenen `IS_ILANI_01`, dönen `FALLBACK_GENEL` (layer: fallback) — soru: "is"
- `Q25b` [boundary] beklenen `SAHTE_SAVCI_01`, dönen `FALLBACK_GENEL` (layer: fallback) — soru: "savci"

## Eval'in Eval'i (Known-Bad Sağlık Testi)
`node eval/run_eval.mjs --known-bad` ile ayrıca doğrulanmalıdır: rastgele `clip_id` seçen sahte bir router aynı sette Top-1 < %20 almalıdır; almazsa bu eval seti hiçbir şey ölçmüyor demektir.
