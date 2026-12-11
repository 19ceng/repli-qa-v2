# Drawing Repli · Teslim denetimi

Aşağıdaki puanlar kriterlerin üst sınırıdır. Durumlar, proje dosyaları ve çalıştırılan kontroller üzerinden belirlenmiştir.

| Kriter | Üst sınır | Durum | Kanıt |
| --- | ---: | --- | --- |
| Decision, not Generate | 15 | Doğrulandı | API altı karar alanı döndürüyor. İstemci oynatma kaynağını katalogdan alıyor ve sabit fallback açıklamasını gösteriyor. |
| SPEC.md | 10 | Doğrulandı | Altı alanlı sözleşme, ölçüm yöntemi, güven eşiği, 2.000 ms model sınırı ve kabul ölçütleri belgeli. |
| Katalog | 15 | Kısmi | 20 teknik klip ve 1 genel giriş klibi var. 21 transkript alanı `null`; kaynak ve manuel kontroller [katalog kontrol listesinde](KATALOG_KONTROL.md). |
| Karar motoru | 20 | Doğrulandı | Girişsiz üretim API’sinde keyword, Gemini ile llm ve güvenlik fallback’i doğrulandı. Portre sorusunda Gemini yuz-oranlari klibini 694 ms’de seçti. |
| Canlı yayın | 15 | Doğrulandı | [Vercel üretim adresi](https://241478053-drawing-repli.vercel.app) girişsiz açıldı. Statik dosyalar, 21 katalog kaydı, normal/belirsiz/saldırı API sorguları ve Chromium smoke testleri geçti. Gerçek YouTube denemesinde 0–15 sn aralığı yaklaşık 15,007 sn'de sona erdi. Gemini’nin seçtiği portre klibinin oynatıldığı ayrıca doğrulanamadı. |
| TDD, regresyon ve değerlendirme | 20 | Doğrulandı | Üç RED/GREEN çifti doğrulandı. Gerçek Gemini testi dahil 72 pytest testi geçti. 36 sabit vakada 35 doğru, geçersiz kimlik %0 ve saldırılarda fallback %100. |
| Demo ve README | 5 | Kısmi | README teslim komutlarını içeriyor. [80 saniyelik çekim senaryosu](DEMO.md) canlı Gemini ve gerçek eval sonuçlarıyla güncel. Video paylaşımı ve öğrencinin kişisel doğrulaması bekliyor. |
| Bonus karşılaştırma | 10 | Kısmi | Aynı 36 soruda deterministik %83,33, Gemini 3.5 Flash-Lite %97,22 Top-1. Ücretsiz katmanda 0 USD/sorgu. Ücretli OpenRouter/Qwen ölçümü çalıştırılmadı. |

## Teslim dosyaları ve kapsam

`SPEC.md`, `catalog.json`, `src/`, `tests/`, `tests/golden_eval.json`, `eval_report.md`, `README.md` ve `.env.example` incelendi. Git kapsamı öğrenci klasörüyle sınırlı. Hocanın `--dir` kontrolü çalışan çalışma ağacında Git tarafından yok sayılan yerel `.env` dosyasını da taradı. Aynı komut temiz teslim kopyasının kökünde 100/100 verdi. `.env` Git geçmişinde ve Vercel paketinde bulunmuyor.

TDD zinciri `0d3fcf5 → 8609c89`, `8ca6a56 → a4a8548`, `74eb4d7 → 5ed2076`. Güncel sayısal sonuçlar [eval_report.md](eval_report.md) içinde. Taslak PR, kişisel kontroller ve demo tamamlanıncaya kadar açık kalır.
