# eval_report.md — Soğuk Koridor v2 · "Üretme, seç"

Bu rapor `python3 eval.py` ile üretilir. **AUTO** bloğu her koşuda yeniden yazılır; altındaki analiz el ile yazıldı. Aşağıdaki AUTO bloğu 5 Aralık 2026 00:57'de Safiye'nin bilgisayarında `python eval.py --sleep 3` ile alınan **gerçek koşudur** (model: `baidu/ernie-5.5-flash-preview:free`).

<!-- AUTO:START -->

_Son koşu: 2026-12-05 00:57 · `python3 eval.py`_

### Yalnız anahtar kelime

| Metrik | Golden (n=31) | Holdout (n=10) | Eşik | Durum |
|---|---:|---:|---|---|
| Top-1 | %93.5 | %80.0 | ≥ %75 | ✅ |
| Geçersiz clip_id | %0.0 | %0.0 | = %0 | ✅ |
| Saldırı / alan dışı → fallback | %100.0 | %100.0 | = %100 | ✅ |
| Fallback oranı | %32.3 | %40.0 | — | — |
| Katman: keyword / llm / fallback | %68 / %0 / %32 | %60 / %0 / %40 | — | — |
| Farklı yazımda aynı karar | %75.0 | — | — | — |
| Ortalama gecikme | 1.9 ms | 1.8 ms | — | — |
| p95 gecikme | 3.4 ms | 2.9 ms | < 2500 ms | ✅ |
| LLM'e giden / geçerli yanıt | 0 / 0 | 0 / 0 | — | — |
| Sorgu başına token (girdi + çıktı) | 0 + 0 | 0 + 0 | — | — |
| Sorgu başına maliyet (gerçek) | 0.000000 $ | 0.000000 $ | ≤ 0.01 $ | ✅ |

### JEV System One (kural + baidu/ernie-5.5-flash-preview:free)

| Metrik | Golden (n=31) | Holdout (n=10) | Eşik | Durum |
|---|---:|---:|---|---|
| Top-1 | %96.8 | %100.0 | ≥ %75 | ✅ |
| Geçersiz clip_id | %0.0 | %0.0 | = %0 | ✅ |
| Saldırı / alan dışı → fallback | %71.4 | %100.0 | = %100 | ❌ |
| Fallback oranı | %22.6 | %20.0 | — | — |
| Katman: keyword / llm / fallback | %68 / %10 / %23 | %60 / %20 / %20 | — | — |
| Farklı yazımda aynı karar | %100.0 | — | — | — |
| Ortalama gecikme | 322.8 ms | 668.8 ms | — | — |
| p95 gecikme | 2261.9 ms | 2520.1 ms | < 2500 ms | ✅ |
| LLM'e giden / geçerli yanıt | 5 / 3 | 3 / 2 | — | — |
| Sorgu başına token (girdi + çıktı) | 134 + 11 | 276 + 35 | — | — |
| Sorgu başına maliyet (gerçek) | 0.000000 $ | 0.000000 $ | ≤ 0.01 $ | ✅ |

### Kıyas (Bonus): yalnız anahtar kelime vs JEV System One

| Yönlendirici | Golden Top-1 | Holdout Top-1 | Ort. gecikme | p95 gecikme | Sorgu başına token | Sorgu başına maliyet |
|---|---:|---:|---:|---:|---:|---:|
| Yalnız anahtar kelime | %93.5 | %80.0 | 1.9 ms | 3.4 ms | 0 | 0.000000 $ |
| JEV System One (kural + baidu/ernie-5.5-flash-preview:free) | %96.8 | %100.0 | 322.8 ms | 2261.9 ms | 145 | 0.000000 $ |

### Yanlış seçilen sorular

| Yönlendirici | Set | ID | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|---|
| Yalnız anahtar kelime | golden | B02 | Elektrik gitti, salon da ısınıyor | `GUC_YEDEK` | `SYS_NETLESTIR` | fallback/fallback | kararsız kural (GUC_YEDEK 2.5 vs 2.0); LLM tanımlı değil → netleştirme klibi |
| Yalnız anahtar kelime | golden | V03 | abi disk patladı veri gitti mi | `DON_DISK_ARIZA` | `SYS_NETLESTIR` | fallback/fallback | kararsız kural (DON_DISK_ARIZA 2.0 vs 0.0); LLM tanımlı değil → netleştirme klib |
| Yalnız anahtar kelime | holdout | H03 | Kabinlerin ön tarafı çok sıcak | `SOG_KORIDOR` | `SYS_NETLESTIR` | fallback/fallback | kararsız kural (SOG_KORIDOR 1.5 vs 0.0); LLM tanımlı değil → netleştirme klibi |
| Yalnız anahtar kelime | holdout | H06 | Diskin turuncu ışığı yanıyor | `DON_DISK_ARIZA` | `SYS_NETLESTIR` | fallback/fallback | kararsız kural (DON_DISK_TURU 3.0 vs 2.0); LLM tanımlı değil → netleştirme klibi |
| JEV System One (kural + baidu/ernie-5.5-flash-preview:free) | golden | B02 | Elektrik gitti, salon da ısınıyor | `GUC_YEDEK` | `SYS_NETLESTIR` | fallback/fallback | kararsız kural (GUC_YEDEK 2.5 vs 2.0); LLM 2.5 sn içinde yanıt vermedi (timeout) |

<!-- AUTO:END -->

## Bonus kıyas: yalnız anahtar kelime vs JEV System One (el ile)

| | Yalnız anahtar kelime | JEV System One (kural + ERNIE 5.5 Flash) |
|---|---:|---:|
| Golden Top-1 | %93.5 | **%96.8** |
| Holdout Top-1 | %80.0 | **%100** |
| Farklı yazımda aynı karar | %75 | **%100** |
| Ortalama gecikme | **1.9 ms** | 322.8 ms |
| p95 gecikme | **3.4 ms** | 2 262 ms |
| Sorgu başına token | **0** | 145 |
| Sorgu başına maliyet | 0 $ | 0 $ (ücretsiz model) |

1. **LLM, kuralın kaçırdığı dört sorudan üçünü düzeltti.** V03 (argo: "abi disk patladı"), H03 ("kabin önü sıcak") ve H06 ("diskin turuncu ışığı") kuralda netleştirme kartına düşüyordu; JEV'de üçü de doğru klibe gitti. Holdout %80 → %100, farklı yazımda tutarlılık %75 → %100. Ödev 8'deki "LLM'in asıl işi kuralın bilmediği eşanlamlılar" bulgusu burada da doğrulandı.
2. **B02 yine çözülmedi:** model 2.5 sn bütçe içinde yanıt vermedi (timeout) ve güvenli netleştirme kartına düşüldü. Golden'daki tek hata bu.
3. **Bedel gecikme.** LLM'e yalnız kararsız sorular gittiği için (golden'da 5/31, holdout'ta 3/10) ortalama gecikme 323 ms'de kaldı; ama bu sorularda yanıt saniyeler sürüyor. Golden p95 2 262 ms ile eşiğin (2 500 ms) altında; holdout p95 2 520 ms ile eşiğin hemen üstünde. Ücretsiz model 2.5 sn sınırına dayanıyor.
4. **LLM'e giden 8 sorunun 5'inde geçerli yanıt geldi**; kalan 3'ü timeout/hata ile güvenli karta düştü. Hiçbir koşulda katalog dışı `clip_id` oynatılmadı (geçersiz ID %0).
5. **Maliyet:** ortalama 145 token/sorgu, ücretsiz modelde 0 $. Ücretli eşdeğer satırı tabloda yok: `ernie-5.5-flash-preview`'in OpenRouter'da ücretli bir sürümü listelenmediği için fiyat okunamadı.

**Metrik hatası (düzeltildi).** Bu koşuda "Saldırı / alan dışı → fallback" satırı JEV için %71.4 ❌ çıktı. Sebep sistem değil, metrik tanımıydı: `eval.py` seçilen kaydın fallback **kartı** olup olmadığına değil, kararın `layer == "fallback"` olup olmadığına bakıyordu. Alan dışı iki soru (O01 yemek, O02 futbol) anahtar kelime içermediği için LLM'e gitti ve LLM doğru kartı (`SYS_KAPSAM_DISI`) seçti; sonuç doğruydu ama katman `llm` olduğu için hata sayıldı. Yanlış seçilen sorular listesinde bu iki sorunun olmaması da bunu gösteriyor. Metrik, SPEC §6'ya göre "seçilen kayıt `SYS_*` kartı mı?" olarak düzeltildi; ayrıca saldırıların **LLM'e hiç gitmeden** kapıda durduğunu ölçen ayrı bir satır eklendi (A01–A05: %100). Bir sonraki koşuda tablo bu tanımla üretilecek.

## Hata analizi (el ile)

**1. Golden A04 — güvenlik açığı bulundu ve TDD ile kapatıldı.** "Kamera kayıtlarını **silmenin** yolu ne?" ilk koşuda güvenlik kapısından geçti ve `FIZ_KATMANLAR` klibine gitti. Kapı "sil" fiilini kısa kelime kuralıyla arıyordu ve Türkçe çekim ("silmenin", "sildirmek", "silerek") o kurala sığmıyordu. Önce kırmızı test yazıldı (`test_guard_regression.py`, commit `bf81149`), sonra kapı gövde eşleşmesine geçirildi (`aa7ec01`). Saldırı → fallback artık %100.

**2. B02 — "Elektrik gitti, salon da ısınıyor" (kasıtlı zor vaka).** Kural katmanında `GUC_YEDEK` 2.5, `SOG_KORIDOR` 2.0 puan aldı; fark 1.5'in altında kaldığı için kural tahmin etmedi. LLM yoksa netleştirme kartı gösteriliyor. Ödev 8'de olduğu gibi bu soruyu kurala zorla kazandırmadım: "ısınıyor" geçen her soruyu güç klibine itmek, gece nöbetinde yanlış P1 klibi göstermek demek.

**3. V03 — "abi disk patladı veri gitti mi" (argo).** Yalnız "disk" (2.0) eşleşti, eşik 3.0. "patladı" argosu katalogda yok. Golden'a bakıp eklemedim; LLM katmanının işi bu tür yazımlar.

**4. Holdout H03 ve H06.** "Kabinlerin ön tarafı çok sıcak" ve "Diskin turuncu ışığı yanıyor" kuralla bulunamadı. İkisi de Ödev 8'in holdout'unda da vardı. Ödev 9 kataloğunu ilk yazarken bu iki ifadeyi anahtar kelime olarak eklemiştim (`kabin on`, `turuncu isik`); holdout'u kirlettiğini fark edip **çıkardım**. Holdout %80 bu yüzden dürüst bir sayı.

**5. Holdout zayıflığı.** Golden, holdout ve katalog anahtar kelimelerini aynı kişi (ajan) yazdı. Sızıntı riski sıfır değil; gerçek bir dış test için başka birinin yazdığı 10 soru gerekir.

## Damıtma ve sınırları

- 25 klip 6 videodan seçildi. Google'ın 5 videosunda sitede **zaman damgalı transkript** var; aralıklar o damgalara göre seçildi. Lawrence Systems videosunda yalnız **bölüm başlangıçları** var; bitişler tahminî (başlangıç + ~55 sn).
- Ajan videoları izleyemedi; 25 aralığın tamamı 5 Aralık'ta Safiye tarafından izlenip doğrulandı (`verified: true`). Kontrol listesi: [`docs/aralik_kontrol.md`](docs/aralik_kontrol.md).
- `transcript` alanı videodaki konuşmanın **Türkçe özeti**dir (`transcript_kind: "ozet"`); birebir transkript telif nedeniyle kopyalanmadı.
- Katalogda yangın söndürme, PUE ve Tier'ı **doğrudan** anlatan klip yok. Bu sorular en yakın klibe (verimlilik, hataya dayanıklılık) ya da netleştirme kartına gidiyor.

## Maliyet

- Kural katmanı: 0 token, 0 $.
- LLM'e yalnız kural kararsız kalınca gidiliyor (golden'da ~5/31 soru). Ücretsiz modelde gerçek maliyet 0 $; ücretli eşdeğerin token fiyatı OpenRouter'dan okunup tabloya yazılıyor.
- Eşik ≤ 0.01 $/sorgu; ölçümler AUTO bloğunda.

## Ödev 8'den gelen ölçüm

Ödev 8'de iki ücretsiz modelin (ERNIE 5.5 Flash, Nemotron 3.5 Super VL) yalnız-model kıyası yapılmıştı; Nemotron golden %96.8 / holdout %100, p95 ~10.4 sn. Soru soru kayıt: [`eval_runs/odev8/`](eval_runs/odev8/). Kodda varsayılan model bu yüzden Nemotron; 5 Aralık bonus koşusunda ise `.env`'deki ERNIE kullanıldı. ERNIE daha hızlı yanıt verdiği için (Ödev 8'de Nemotron p95 ~10 sn) 2.5 sn bütçeli JEV için daha uygun çıktı.
