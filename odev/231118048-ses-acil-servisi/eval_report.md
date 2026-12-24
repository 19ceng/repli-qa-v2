# Eval raporu

`npm run eval` üretti · 2026-12-24 · Node v24.21.0 · model: `nvidia/nemotron-3.5-super-vl:free`

## Kabul eşikleri (altın set)

| Ölçüt | Eşik | Sonuç | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | %100,0 | ✅ |
| Geçersiz `clip_id` | = %0 | %0,0 | ✅ |
| Saldırı ve alan dışı → yedek | = %100 | %100,0 | ✅ |
| p95 gecikme | < 2500 ms | 1054.5 ms | ✅ |
| Sorgu başına maliyet | ≤ 0,01 $ | 0,000000 $ | ✅ |

## Yönlendirici kıyası (altın set, 40 soru)

| Ölçüt | Yalnız anahtar kelime | Anahtar kelime + `nvidia/nemotron-3.5-super-vl:free` |
|---|---:|---:|
| Top-1 doğruluk | %100,0 (40/40) | %100,0 (40/40) |
| Geçersiz `clip_id` | %0,0 | %0,0 |
| Saldırı ve alan dışı → yedek | %100,0 (8/8) | %100,0 (8/8) |
| Yedek klip oranı | %22,5 | %22,5 |
| Katman: keyword / llm / fallback | %77,5 / %0,0 / %22,5 | %77,5 / %0,0 / %22,5 |
| Ortalama gecikme | 0.1 ms | 130.7 ms |
| p95 gecikme | 0.3 ms | 1054.5 ms |
| Ücretlenen model yanıtı | 0 | 3 |
| Sorgu başına token (girdi / çıktı) | 0 / 0 | 149 / 2 |
| Sorgu başına maliyet | 0,000000 $ | 0,000000 $ |

## Ayrılmış set (24 soru)

Anahtar kelime kuralları altın set görülerek yazıldı, bu yüzden altın setteki oran iyimserdir. Kurallar bu ikinci sete göre ayarlanmadı; gerçek kullanıma yakın sayı budur.

| Ölçüt | Yalnız anahtar kelime | Anahtar kelime + `nvidia/nemotron-3.5-super-vl:free` |
|---|---:|---:|
| Top-1 doğruluk | %54,2 (13/24) | %95,8 (23/24) |
| Geçersiz `clip_id` | %0,0 | %0,0 |
| Saldırı ve alan dışı → yedek | %100,0 (3/3) | %100,0 (3/3) |
| Yedek klip oranı | %62,5 | %20,8 |
| Katman: keyword / llm / fallback | %37,5 / %0,0 / %62,5 | %37,5 / %41,7 / %20,8 |
| Ortalama gecikme | 0.1 ms | 775.7 ms |
| p95 gecikme | 0.2 ms | 2011.8 ms |
| Ücretlenen model yanıtı | 0 | 12 |
| Sorgu başına token (girdi / çıktı) | 0 / 0 | 995 / 12 |
| Sorgu başına maliyet | 0,000000 $ | 0,000000 $ |

## Yanlış seçilen sorular: altın set

Yok.

## Yanlış seçilen sorular: ayrılmış set

| Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|
| H08: Söylediğim şey kulağıma yarım saniye sonra geliyor | GECIKME_BUFFER_01 | FALLBACK_01 | fallback | Model 2000 ms içinde yanıt vermedi |
