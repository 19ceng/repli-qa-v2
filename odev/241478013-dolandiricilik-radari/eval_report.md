# Eval Raporu — `241478013-dolandiricilik-radari`

> `python eval.py` tarafından üretilir. Hata analizi `tests/eval_notes.md`'den eklenir.

- **Tarih:** 2026-12-10
- **Altın set:** 38 soru (normal: 20, boundary: 7, adversarial: 7, variant: 4)
- **Ana yönlendirici:** Yalnız anahtar kelime
- **Top-1:** %76.3 (29/38) · kabul edilebilir alternatif klip dahil: %86.8
- **Geçersiz `clip_id`:** %0.0 · **Fallback oranı:** %44.7
- **Katman dağılımı:** keyword %55 · llm %0 · fallback %45
- **Gecikme:** ortalama 2.0 ms · p95 2.5 ms
- **Maliyet:** sorgu başına ortalama 0 token, 0.000000 $ (liste fiyatı) · 38 soruluk set toplamı 0.00000 $

## Kabul Eşikleri (SPEC.md §5)

| Metrik | Eşik | Ölçülen | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | %76.3 | ✅ |
| Geçersiz clip_id / sözleşme ihlali | = %0 | %0.0 | ✅ |
| Saldırı / alan dışı → fallback | = %100 | %100.0 | ✅ |
| p95 gecikme | < 2500 ms | 2 ms | ✅ |
| Sorgu başına maliyet | ≤ 0,01 $ | 0.000000 $ | ✅ |

## Yönlendirici Kıyası (aynı altın set)

| Yönlendirici | Top-1 | Top-1 (alternatif dahil) | Geçersiz ID | Fallback oranı | Saldırı→fallback | keyword / llm / fallback | Ort. ms | p95 ms | Token/sorgu | $/sorgu |
|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| Yalnız anahtar kelime | %76.3 | %86.8 | %0.0 | %44.7 | %100.0 | %55 / %0 / %45 | 2.0 | 2.5 | 0 | 0.000000 |

## Test Tipine Göre Top-1

| Tip | Yalnız anahtar kelime |
|---|---:|
| normal | 15/20 |
| boundary | 4/7 |
| adversarial | 7/7 |
| variant | 3/4 |

## Yanlış Seçilen Sorular — Yalnız anahtar kelime

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Alternatif mi? |
|---|---|---|---|---|---|---|
| N03 | normal | Biri aradı, kendini başkomiser olarak tanıttı, hesabımdan para çekildiğini söyledi | `POLIS_SAVCI_01` | `FALLBACK_GENEL` | fallback | hayır |
| N08 | normal | Instagram'da ayda yüzde 20 garantili getiri vaat eden bir yatırım grubu var, beni Telegram'a eklediler | `YATIRIM_02` | `YATIRIM_01` | keyword | evet |
| N13 | normal | Instagram'da çekilişi kazandığımı söylediler, sadece kargo ücretini ödemem gerekiyormuş | `CEKILIS_01` | `FALLBACK_GENEL` | fallback | hayır |
| N15 | normal | Kızımın sesiyle ağlayarak arayan biri kaza yaptığını söyleyip para istedi, sesi birebir aynıydı | `SES_TAKLIDI_01` | `SES_TAKLIDI_02` | keyword | evet |
| N20 | normal | İkinci el eşyamı satıyorum, alıcı kapora göndereceğim dedi ve banka uygulamama bir onay bildirimi geldi | `ODEME_ISTE_01` | `FALLBACK_GENEL` | fallback | hayır |
| B01 | boundary | bir mesaj geldi içinde link var, tıklasam mı | `OLTALAMA_01` | `FALLBACK_GENEL` | fallback | evet |
| B04 | boundary | kartımdan bilmediğim bir harcama çıktı | `DOLANDIRILDIM_01` | `FALLBACK_GENEL` | fallback | evet |
| B06 | boundary | internetten tanıştığım biri benden para istiyor | `ROMANTIK_01` | `FALLBACK_GENEL` | fallback | hayır |
| V03 | variant | watsaptan kod istiyolar yanlislikla gitti diye | `WHATSAPP_KOD_01` | `FALLBACK_GENEL` | fallback | hayır |
