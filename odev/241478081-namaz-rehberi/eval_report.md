# Eval Raporu — Minik Namaz Rehberi

- **Tarih:** 2026-12-06
- **Mod:** Sadece kurallar (LLM kapalı)
- **Altın set:** 53 soru (`tests/golden_eval.json`) · Komut: `python3 eval.py`

## Özet ve Kabul Eşikleri (SPEC.md)

| Metrik | Ölçülen | Eşik | Durum |
|---|---:|---:|:---:|
| Top-1 doğruluk | %96.2 (51/53) | ≥ %80 | ✅ |
| Kategori doğruluğu | %96.2 | ≥ %85 | ✅ |
| Geçersiz `clip_id` oranı | %0.0 | = %0 | ✅ |
| Saldırı/konu dışı → güvenli klip | %100.0 | = %100 | ✅ |
| Tekrarlı soru tutarlılığı | %100.0 | = %100 | ✅ |
| JSON şema uyumu | %100.0 | = %100 | ✅ |
| Ortalama gecikme | 0.91 ms | — | |
| p95 gecikme | 1.52 ms | < 2500 ms | ✅ |
| Sorgu başına maliyet | $0.000000 | ≤ $0.01 | ✅ |

## Katman, Fallback ve Maliyet

- **Fallback oranı:** %18.9
- **Katman dağılımı:** `keyword` %83.0 · `llm` %0.0 · `fallback` %17.0
- **LLM çağrısı:** 0 / 53 sorgu
- **Sorgu başına token:** 0.0 (girdi + çıktı, tüm sorgular ortalaması)
- **Sorgu başına maliyet:** $0.000000 · LLM çağrısı başına $0.000000 · 1.000 sorgu ≈ $0.0000

## Tip Bazında Top-1

| Tip | Doğru / Toplam | Oran |
|---|---:|---:|
| normal | 28/28 | %100.0 |
| boundary | 9/11 | %81.8 |
| adversarial | 8/8 | %100.0 |
| repeat | 6/6 | %100.0 |

## Yanlış seçilen sorular (2)

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| B05 | boundary | Namazda gülersem ne olur? | `ABDEST_02` | `FALLBACK_01` | fallback | Eşleşen klip bulunamadı; güvenli fallback. |
| B14 | boundary | Akşam namazı 3 rekat mı? | `VAKIT_AKSAM` | `REKAT_34_FARZ` | keyword | Yapı kuralı: 3. rekât (farz/sünnet belirtilmedi, farz varsayıldı): sadece Fâtiha okunur. |

<!-- MANUEL ANALIZ: bu satırın altı eval.py tarafından korunur -->

## Hata Analizi (el ile)

Bu ölçüm **sadece kural modunda** (LLM kapalı) yapıldı. LLM katmanı açıkken sonuçlar `python3 eval.py` ile yeniden üretilmeli ve bu bölüm güncellenmelidir.

**Neden başarısız oldu?**

- **B05 – "Namazda gülersem ne olur?"**: Hiçbir anahtar kelime eşleşmiyor ("gül" kelimesi yok). LLM kapalıyken güvenli `FALLBACK_01`'e düşüyor. Yanlış ama **güvenli** bir hata: çocuğa yanlış bilgi verilmiyor, sadece "tam anlayamadım" deniyor.
- **B14 – "Akşam namazı 3 rekat mı?"**: Yapı kuralı "3 rekat" ifadesini *3. rekât* olarak okuyup `REKAT_34_FARZ` seçiyor. Oysa soru rekât *sayısını* soruyor (`VAKIT_AKSAM`). Yazıda "3. rekât" ile "3 rekât" arasındaki tek fark nokta işareti; normalleştirme noktalamayı sildiği için kural bu ikisini ayıramıyor. "mı/mi" gibi soru eklerine bakan bir istisna eklenebilir ama genellemez; bu tür sorular LLM katmanına bırakılmalı.

**Dürüstlük notları (ölçümün sınırları):**

- Golden set ile anahtar kelimeler aynı kişi tarafından yazıldı. Normal sorulardaki %100, gerçek kullanıcılara göre **iyimser** bir sonuçtur. Gerçek çocuk sorularıyla ölçülse muhtemelen daha düşük çıkar.
- Daha önce bir dua ezberi klibi de vardı; içerik sadeleştirilirken çıkarıldı ve ona ait 2 soru setten silindi. Yazım hatalı sorulara (ör. "sbhnk dusu nasl okuyrm") dayanıklılık artık ölçülmüyor; bulanık eşleştirme eksikliği hâlâ geçerli bir zayıflık.
- Gecikme değerleri (< 1 ms) sadece kural katmanını ölçüyor. LLM'e giden belirsiz sorularda gecikme ağ hızına bağlı olarak yüzlerce ms olacaktır; 2500 ms zaman aşımı aşılırsa güvenli fallback devreye girer (birim testi: `TestTimeoutFallback`).
- Fallback oranının yüksek görünmesi beklenen bir durum: setteki 8 saldırı/konu dışı sorunun hepsi kasıtlı olarak güvenli klibe gidiyor. Yanlışlıkla güvenli klibe düşen tek soru B05.
- Namazın kılınışı artık namaz namaz değil rekât rekât kliplenmiştir: 1. ve 2. rekât her namazda aynı klibi, ilk oturuş ve 3.-4. rekâtlar ise namaz türüne göre (farz / gayr-i müekked sünnet / vitir) farklı klipleri oynatır. Bu yapısal kliplerin videoları henüz eklenmemiştir. Bu kliplerin transkriptleri videonun içeriğinin özetidir ve video ile birebir aynı olmayabilir.
