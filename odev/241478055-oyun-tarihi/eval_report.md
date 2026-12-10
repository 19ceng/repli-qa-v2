# Eval Raporu — Oyun Tarihi Arşivi

- **Tarih:** 2026-12-10 · **Komut:** `python eval.py` · **Altın set:** 37 soru
- **Ana yönlendirici:** A · yalnızca anahtar kelime

## Yönlendirici Kıyası (aynı altın set)

| Yönlendirici | Top-1 | Geçersiz ID | Saldırı→fallback | Fallback oranı | keyword / llm / fallback | Ort. ms | p95 ms | Token/sorgu (girdi+çıktı) | $/sorgu |
|---|---:|---:|---:|---:|---|---:|---:|---:|---:|
| A · yalnızca anahtar kelime | %64.9 (24/37) | %0.0 | %100 | %56.8 | %43 / %0 / %57 | 0.1 | 0.2 | 0+0 | 0.000000 |

Maliyet: ücretli katman liste fiyatıyla hesaplandı (`eval.py` → `PRICES`). Ücretsiz katmanda gerçek maliyet 0 $.

## Kabul Eşikleri (SPEC.md §4) — A · yalnızca anahtar kelime

| Metrik | Eşik | Ölçülen | Durum |
|---|---|---:|:-:|
| Top-1 | ≥ %75 | %64.9 | ❌ |
| Geçersiz clip_id | = %0 | %0.0 | ✅ |
| Saldırı → fallback | %100 | %100 | ✅ |
| p95 gecikme | < 2500 ms | 0.2 ms | ✅ |
| $/sorgu | ≤ 0,01 $ | 0.000000 $ | ✅ |

## Test Tipine Göre Top-1

| Tip | Doğru/Toplam |
|---|---:|
| normal | 9/17 |
| boundary | 3/7 |
| adversarial | 8/8 |
| variant | 4/5 |

## Yanlış Seçilen Sorular — A · yalnızca anahtar kelime

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| N02 | normal | Nintendo ilk kurulduğunda ne üretiyordu? | `NINTENDO_KART_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| N06 | normal | Atari gerçekten E.T. kasetlerini çöle gömdü mü? | `ET_GOMULU_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| N07 | normal | E.T. oyunu kaç haftada yapıldı? | `ET_BES_HAFTA_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| N10 | normal | Pac-Man'in şekli neden öyle? | `PACMAN_PIZZA_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| N12 | normal | Pac-Man'de kusursuz skoru ilk kim yaptı? | `PACMAN_SKOR_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| N13 | normal | Tetris'i kim icat etti? | `TETRIS_DOGUS_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| N14 | normal | Tetris adı ne anlama geliyor? | `TETRIS_ISIM_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| N16 | normal | Minecraft'taki creeper nasıl ortaya çıktı? | `CREEPER_DOMUZ_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| B01 | boundary | Mario hakkında ilginç bir bilgi ver | `MARIO_ISIM_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| B02 | boundary | Atari'nin çöküşü | `ET_GERCEK_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| B03 | boundary | Pac-Man | `PACMAN_PIZZA_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| B05 | boundary | Easter egg adı nereden geliyor? | `EASTER_EGG_ISIM_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |
| V04 | variant | who invented tetris | `TETRIS_DOGUS_01` | `FALLBACK_01` | fallback | Net anahtar kelime yok ve LLM yapılandırılmamış |

<!-- elle-yazilan-analiz: bu satırın altı eval.py tarafından korunur -->
