# Eval Raporu — `241478043-241478077-tarih-pusulasi`

- **Tarih:** 2026-12-09
- **Ekip:** Yasemin Artun (`241478043`) · Melike Aydemir (`241478077`)
- **Altın Test Seti:** 28 soru (`tests/golden_eval.json`)
- **Aktif Aşama 2 Modeli:** `gemini-3.5-flash-lite`

## 1. Ana Metrikler (JEV System-1 Hibrit)

- **Top-1 Doğruluk:** **%96.4** (27 / 28) *(Eşik: ≥ %75)*
- **Geçersiz `clip_id` Oranı:** **%0.0** *(Eşik: %0.0)*
- **Fallback Oranı:** %21.4 (6 / 28)
- **Katman Dağılımı:** `keyword` %67.9 · `llm` %10.7 · `fallback` %21.4
- **Ortalama Gecikme:** 122.47 ms · **p95 Gecikme:** 1054.27 ms *(Eşik: < 2500 ms)*
- **Token & Maliyet:** Toplam 4115 token · Sorgu başına ort. **147.0 token** · **$0.000013 / sorgu** *(Eşik: ≤ $0.01)*

## 2. Bonus +10: İki Yönlendirici Kıyaslaması (`keyword-only` vs. `JEV System-1 Hibrit`)

| Yönlendirici | Top-1 (%) | Geçersiz ID | Katman (`kw / llm / fb`) | Ort. Gecikme | p95 Gecikme | Ort. Maliyet ($/sorgu) |
|---|---:|---:|---|---:|---:|---:|
| Yalnızca Anahtar Kelime (`keyword-only`) | %85.7 (24/28) | %0.0 | %67.9 / %0.0 / %32.1 | 1.68 ms | 3.05 ms | $0.000000 |
| JEV System-1 Hibrit (`keyword + gemini-3.5-flash-lite`) | %96.4 (27/28) | %0.0 | %67.9 / %10.7 / %21.4 | 122.47 ms | 1054.27 ms | $0.000013 |

## 3. Soru Tipine Göre Dağılım (Hibrit)

| Soru Tipi | Adet | Top-1 Doğruluk |
|---|---:|---:|
| `normal` | 13 | %100.0 (13/13) |
| `boundary` | 6 | %83.3 (5/6) |
| `adversarial` | 6 | %100.0 (6/6) |
| `variant` | 3 | %100.0 (3/3) |

## 4. Yanlış Seçilen Sorular (Hata Analizi)

- **Q17 (`boundary`):** `Eski Türk toplulukları tarih boyunca nasıl bu kadar çok siyasi birlik kurdu?` → Beklenen `DEVLET_KURMA_01`, Gelen `ORHUN_YAZITLARI_01` (`keyword`, *Anahtar kelime eşleşmesi: eski turk.*)

### `keyword-only` Modunda Kaçırılan Sınır Soruları

- **Q14:** `Mustafa Kemal rejim değişikliğini ilan öncesi neden yakın arkadaşlarına bile açamadı?` → `FALLBACK_TARIH_01` (Beklenen: `ATATURK_YAKIN_CEVRE_01`)
- **Q15:** `1800'lü yıllar Osmanlı için niçin çok kritik bir asır sayılıyor?` → `FALLBACK_TARIH_01` (Beklenen: `EN_UZUN_YUZYIL_01`)
- **Q16:** `Doğu'daki bir ada ülkesi Batı'dan teknoloji almayı nasıl başardı?` → `FALLBACK_TARIH_01` (Beklenen: `JAPONYA_MODERNLESME_01`)
- **Q17:** `Eski Türk toplulukları tarih boyunca nasıl bu kadar çok siyasi birlik kurdu?` → `ORHUN_YAZITLARI_01` (Beklenen: `DEVLET_KURMA_01`)
