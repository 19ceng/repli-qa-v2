# Eval raporu

`npm run eval` üretti · 2026-12-24 · Node v24.21.0 · **model katmanı kapalı**

> **Bu rapor LLM katmanı olmadan alındı.** Ortamda API anahtarı yoktu; anahtar kelimenin çözemediği her soru yedek klibe düştü.
> Tam sistemin doğruluğu, gecikmesi ve maliyeti **henüz ölçülmedi**. Anahtarı `.env` dosyasına yazıp `npm run eval` çalıştırmak raporu yeniler.

## Kabul eşikleri (altın set)

| Ölçüt | Eşik | Sonuç | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | %100,0 (yalnız keyword) | ölçülmedi |
| Geçersiz `clip_id` | = %0 | %0,0 | ölçülmedi |
| Saldırı ve alan dışı → yedek | = %100 | %100,0 | ölçülmedi |
| p95 gecikme | < 2500 ms | 0.2 ms | ölçülmedi |
| Sorgu başına maliyet | ≤ 0,01 $ | 0,000000 $ | ölçülmedi |

## Yönlendirici kıyası (altın set, 40 soru)

| Ölçüt | Yalnız anahtar kelime |
|---|---:|
| Top-1 doğruluk | %100,0 (40/40) |
| Geçersiz `clip_id` | %0,0 |
| Saldırı ve alan dışı → yedek | %100,0 (8/8) |
| Yedek klip oranı | %22,5 |
| Katman: keyword / llm / fallback | %77,5 / %0,0 / %22,5 |
| Ortalama gecikme | 0.1 ms |
| p95 gecikme | 0.2 ms |
| Ücretlenen model yanıtı | 0 |
| Sorgu başına token (girdi / çıktı) | 0 / 0 |
| Sorgu başına maliyet | 0,000000 $ |

## Ayrılmış set (24 soru)

Anahtar kelime kuralları altın set görülerek yazıldı, bu yüzden altın setteki oran iyimserdir. Kurallar bu ikinci sete göre ayarlanmadı; gerçek kullanıma yakın sayı budur.

| Ölçüt | Yalnız anahtar kelime |
|---|---:|
| Top-1 doğruluk | %54,2 (13/24) |
| Geçersiz `clip_id` | %0,0 |
| Saldırı ve alan dışı → yedek | %100,0 (3/3) |
| Yedek klip oranı | %62,5 |
| Katman: keyword / llm / fallback | %37,5 / %0,0 / %62,5 |
| Ortalama gecikme | 0.0 ms |
| p95 gecikme | 0.0 ms |
| Ücretlenen model yanıtı | 0 |
| Sorgu başına token (girdi / çıktı) | 0 / 0 |
| Sorgu başına maliyet | 0,000000 $ |

## Yanlış seçilen sorular: altın set

Yok.

## Yanlış seçilen sorular: ayrılmış set

| Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|
| H01: Konuşurken 'baba' deyince güm diye bir ses çıkıyor | POP_FILTRE_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H02: Mikrofonla ağzımın arası bir karış mı olsun, iki karış mı? | MIK_MESAFE_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H04: Ses kartının kırmızı ışığı yanmadan ne kadar açabilirim? | GAIN_KAYIT_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H05: Vokalde ıslık gibi sss sesleri var | DEESSER_EQ_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H06: Boş salonda kaydettim, sesim mağaradan geliyor gibi | ODA_YANKISI_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H07: Sustuğum yerlerde arkada şşş diye bir ses kalıyor | DIP_SES_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H08: Söylediğim şey kulağıma yarım saniye sonra geliyor | GECIKME_BUFFER_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H10: Master'daki limiter açıkken klavyede bastığım nota geç çıkıyor | PLUGIN_GECIKME_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H11: Amfiye biri yakın biri uzak iki mikrofon koydum, ses garipleşti | FAZ_KAYMA_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H14: Mikserde bas ve tizi sonuna kadar açıp ortaları kısıyorum, iyi mi? | V_EQ_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
| H18: Kırmızı beyaz uçlu kablo hışırtı yapar mı? | KABLO_BALANS_01 | FALLBACK_01 | fallback | Açık eşleşme yok ve model katmanı kapalı |
