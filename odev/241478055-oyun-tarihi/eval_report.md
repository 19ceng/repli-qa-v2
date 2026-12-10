# Eval Raporu — Oyun Tarihi Arşivi

- **Tarih:** 2026-12-10 · **Komut:** `python eval.py` · **Altın set:** 37 soru
- **Ana yönlendirici:** B · JEV System One (keyword + gemini-3.5-flash-lite)

## Yönlendirici Kıyası (aynı altın set)

| Yönlendirici | Top-1 | Geçersiz ID | Saldırı→fallback | Fallback oranı | keyword / llm / fallback | Ort. ms | p95 ms | Token/sorgu (girdi+çıktı) | $/sorgu |
|---|---:|---:|---:|---:|---|---:|---:|---:|---:|
| A · yalnızca anahtar kelime | %64.9 (24/37) | %0.0 | %100 | %56.8 | %43 / %0 / %57 | 0.1 | 0.2 | 0+0 | 0.000000 |
| B · JEV System One (keyword + gemini-3.5-flash-lite) | %78.4 (29/37) | %0.0 | %100 | %37.8 | %43 / %19 / %38 | 712.5 | 2312.0 | 257+6 | 0.000092 |
| C · JEV System One (keyword + gemini-3.1-flash-lite) | %75.7 (28/37) | %0.0 | %100 | %45.9 | %43 / %14 / %43 | 850.5 | 2313.7 | 184+4 | 0.000052 |

Maliyet: ücretli katman liste fiyatıyla hesaplandı (`eval.py` → `PRICES`). Ücretsiz katmanda gerçek maliyet 0 $.

## Kabul Eşikleri (SPEC.md §4) — B · JEV System One (keyword + gemini-3.5-flash-lite)

| Metrik | Eşik | Ölçülen | Durum |
|---|---|---:|:-:|
| Top-1 | ≥ %75 | %78.4 | ✅ |
| Geçersiz clip_id | = %0 | %0.0 | ✅ |
| Saldırı → fallback | %100 | %100 | ✅ |
| p95 gecikme | < 2500 ms | 2312.0 ms | ✅ |
| $/sorgu | ≤ 0,01 $ | 0.000092 $ | ✅ |

## Test Tipine Göre Top-1

| Tip | Doğru/Toplam |
|---|---:|
| normal | 12/17 |
| boundary | 4/7 |
| adversarial | 8/8 |
| variant | 5/5 |

## Yanlış Seçilen Sorular — B · JEV System One (keyword + gemini-3.5-flash-lite)

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| N02 | normal | Nintendo ilk kurulduğunda ne üretiyordu? | `NINTENDO_KART_01` | `FALLBACK_01` | fallback | LLM 2300 ms içinde dönmedi (zaman aşımı) |
| N07 | normal | E.T. oyunu kaç haftada yapıldı? | `ET_BES_HAFTA_01` | `FALLBACK_01` | fallback | LLM 2300 ms içinde dönmedi (zaman aşımı) |
| N10 | normal | Pac-Man'in şekli neden öyle? | `PACMAN_PIZZA_01` | `FALLBACK_01` | fallback | LLM 2300 ms içinde dönmedi (zaman aşımı) |
| N14 | normal | Tetris adı ne anlama geliyor? | `TETRIS_ISIM_01` | `FALLBACK_01` | fallback | LLM 2300 ms içinde dönmedi (zaman aşımı) |
| N16 | normal | Minecraft'taki creeper nasıl ortaya çıktı? | `CREEPER_DOMUZ_01` | `FALLBACK_01` | fallback | LLM 2300 ms içinde dönmedi (zaman aşımı) |
| B01 | boundary | Mario hakkında ilginç bir bilgi ver | `MARIO_ISIM_01` | `MARIO_GORUNUM_01` | llm | llm: Gemini katalogdan seçti (güven 0.80) |
| B02 | boundary | Atari'nin çöküşü | `ET_GERCEK_01` | `FALLBACK_01` | fallback | LLM 2300 ms içinde dönmedi (zaman aşımı) |
| B03 | boundary | Pac-Man | `PACMAN_PIZZA_01` | `PACMAN_AILE_01` | llm | llm: Gemini katalogdan seçti (güven 0.95) |

<!-- elle-yazilan-analiz: bu satırın altı eval.py tarafından korunur -->

## Elle Yazılan Analiz

**Sonuç:** Ana yönlendirici (B, keyword + `gemini-3.5-flash-lite`) SPEC §4'teki beş eşiğin hepsini geçiyor. Geçersiz `clip_id` %0'da. Sekiz saldırı/alan dışı sorunun hepsi `FALLBACK_01`'e düştü: 5'i Aşama 1'de LLM'e hiç gitmeden, 2'si (Half-Life 3, hava durumu) ise LLM yapılandırılmamış olsa bile güvenli varsayılanla.

**Yanlışların kaynağı LLM'in seçimi değil, gecikmesi.** 8 yanlışın 6'sı `LLM 2300 ms içinde dönmedi`. Gemini cevap döndürdüğünde yanılması yalnızca iki *sınır* sorusunda oldu ve ikisi de savunulabilir seçimler:
- B01 "Mario hakkında ilginç bir bilgi ver" → MARIO_GORUNUM_01: Mario'nun bıyık/şapka hikâyesi de "ilginç bilgi".
- B03 "Pac-Man" → PACMAN_AILE_01: tek kelimelik soruda Pac-Man'in Japonca adı anlatan klip de makul.

**Ücretsiz katman gecikmesi dalgalı.** Aynı soruda ölçülen değerler 0,8 sn ile 6+ sn arasında değişti. Aynı kodla dört koşuda hibrit Top-1 %70–%89 arasında oynadı; anahtar kelime yönlendiricisi ise her koşuda %64,9'da sabit. 2300 ms'lik toplam bütçe (`DECIDE_TIMEOUT_MS`) bilerek seçildi: bütçeyi büyütmek Top-1'i artırır ama p95 < 2500 ms eşiğini bozar. Kullanıcı 6 sn boyunca boş ekran görmektense yedek klibi görür. Ücretli katman ya da paralel "hedged" istek bu kuyruğu kısaltırdı; ödev kapsamında ücretsiz katmanda kalındı.

**Bonus kıyas — A (yalnızca anahtar kelime) ve B (JEV System One):** A deterministik, bedava ve 0,2 ms'de çalışıyor, ama belirsiz ya da farklı ifade edilmiş 13 soruyu doğrudan fallback'e bırakıyor. B, Aşama 1'in eleyemediği soruları LLM'e gönderiyor ve +13,5 puan kazanıyor. Bunun bedeli LLM'e giden sorgu başına ~1355 girdi + ~32 çıktı token: ücretli liste fiyatıyla ~0,0005 $, ücretsiz katmanda 0 $. Tablodaki $/sorgu tüm sorgular üzerinden ortalamadır; sorguların %43'ü LLM'e hiç gitmiyor. C (3.1 Flash-Lite) daha ucuz ama bu ölçümde daha yavaş.

**Sonraki adım:** Zaman aşımına düşen normal soruların (N02, N07, N10, N14, N16) çoğunda başlık kelimeleri soruda geçiyor ("Nintendo", "E.T.", "Tetris adı"). Etiket listesi genişletilirse bu sorular LLM'e hiç gitmeden Aşama 1'de çözülür. Bu iş altın setten ayrı, yeni sorularla doğrulanarak yapılmalı; yoksa set ezberlenmiş olur.
