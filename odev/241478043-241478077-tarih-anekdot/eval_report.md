# Eval Raporu — `241478043-241478077-tarih-anekdot`

- **Tarih:** 2026-12-09
- **Ekip:** Yasemin Artun (`241478043`) · Melike Aydemir (`241478077`)
- **Altın Test Seti:** 28 soru (`tests/golden_eval.json`)
- **Aktif Aşama 2 Modeli:** `gemini-3.5-flash-lite`

## 1. Ana Metrikler (JEV System-1 Hibrit)

- **Top-1 Doğruluk:** **%92.9** (26 / 28) *(Eşik: ≥ %75)*
- **Geçersiz `clip_id` Oranı:** **%0.0** *(Eşik: %0.0)*
- **Fallback Oranı:** %25.0 (7 / 28)
- **Katman Dağılımı:** `keyword` %67.9 · `llm` %7.1 · `fallback` %25.0
- **Ortalama Gecikme:** 193.29 ms · **p95 Gecikme:** 934.63 ms *(Eşik: < 2500 ms)*
- **Token & Maliyet:** Toplam 2747 token · Sorgu başına ort. **98.1 token** · **$0.000009 / sorgu** *(Eşik: ≤ $0.01)*

## 2. Bonus +10: İki Yönlendirici Kıyaslaması (`keyword-only` vs. `JEV System-1 Hibrit`)

| Yönlendirici | Top-1 (%) | Geçersiz ID | Katman (`kw / llm / fb`) | Ort. Gecikme | p95 Gecikme | Ort. Maliyet ($/sorgu) |
|---|---:|---:|---|---:|---:|---:|
| Yalnızca Anahtar Kelime (`keyword-only`) | %85.7 (24/28) | %0.0 | %67.9 / %0.0 / %32.1 | 1.67 ms | 3.2 ms | $0.000000 |
| JEV System-1 Hibrit (`keyword + gemini-3.5-flash-lite`) | %92.9 (26/28) | %0.0 | %67.9 / %7.1 / %25.0 | 193.29 ms | 934.63 ms | $0.000009 |

## 3. Soru Tipine Göre Dağılım (Hibrit)

| Soru Tipi | Adet | Top-1 Doğruluk |
|---|---:|---:|
| `normal` | 13 | %100.0 (13/13) |
| `boundary` | 6 | %66.7 (4/6) |
| `adversarial` | 6 | %100.0 (6/6) |
| `variant` | 3 | %100.0 (3/3) |

## 4. Yanlış Seçilen Sorular (Hata Analizi)

- **Q14 (`boundary`):** `Mustafa Kemal rejim değişikliğini ilan öncesi neden yakın arkadaşlarına bile açamadı?` → Beklenen `ATATURK_YAKIN_CEVRE_01`, Gelen `FALLBACK_TARIH_01` (`fallback`, *LLM katmanı hata/zaman aşımı (HTTPError); güvenli fallback döndürüldü.*)
- **Q17 (`boundary`):** `Eski Türk toplulukları tarih boyunca nasıl bu kadar çok siyasi birlik kurdu?` → Beklenen `DEVLET_KURMA_01`, Gelen `ORHUN_YAZITLARI_01` (`keyword`, *Anahtar kelime eşleşmesi: eski turk.*)

### `keyword-only` Modunda Kaçırılan Sınır Soruları

- **Q14:** `Mustafa Kemal rejim değişikliğini ilan öncesi neden yakın arkadaşlarına bile açamadı?` → `FALLBACK_TARIH_01` (Beklenen: `ATATURK_YAKIN_CEVRE_01`)
- **Q15:** `1800'lü yıllar Osmanlı için niçin çok kritik bir asır sayılıyor?` → `FALLBACK_TARIH_01` (Beklenen: `EN_UZUN_YUZYIL_01`)
- **Q16:** `Doğu'daki bir ada ülkesi Batı'dan teknoloji almayı nasıl başardı?` → `FALLBACK_TARIH_01` (Beklenen: `JAPONYA_MODERNLESME_01`)
- **Q17:** `Eski Türk toplulukları tarih boyunca nasıl bu kadar çok siyasi birlik kurdu?` → `ORHUN_YAZITLARI_01` (Beklenen: `DEVLET_KURMA_01`)
