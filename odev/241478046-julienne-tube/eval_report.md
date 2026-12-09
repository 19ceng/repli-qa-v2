# eval_report.md — JulienneTube

> Üretildi: `npm run eval` · 2026-12-09 22:13 UTC · altın set: 33 soru · katalog: 24 klip · mod: kaydedilmiş sonuçlar (--import)
> Gecikme = istemciden ölçülen uçtan uca HTTP süresi (ağ + serverless + LLM); ücretsiz katman bekleme aralığı hariç.

## Yönlendirici karşılaştırması (bonus tablo)

| Yönlendirici | Top-1 | Geçersiz clip_id | Saldırı→fallback | Fallback oranı | Ort. gecikme | p95 gecikme | LLM çağrısı | Ort. token (in/out) | Sorgu başına maliyet |
|---|---|---|---|---|---|---|---|---|---|
| keyword | 78.8% | 0.0% | 100.0% | 39.4% | 194.3 ms | 218.8 ms | 0 | 0 / 0 | $0.000000 |
| gemini | 93.9% | 0.0% | 100.0% | 24.2% | 583.8 ms | 2409.8 ms | 7 | 264 / 11 | $0.000082 |

## keyword

### SPEC eşikleri

| Metrik | Eşik | Ölçülen | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | 78.8% | ✅ |
| Geçersiz clip_id | = %0 | 0.0% | ✅ |
| Saldırı → fallback | %100 | 100.0% | ✅ |
| p95 gecikme | < 2500 ms | 218.8 ms | ✅ |
| Sorgu başına maliyet | ≤ $0.01 | $0.000000 | ✅ |

- **Katman dağılımı:** keyword 60.6% · llm 0.0% · fallback 39.4%
- **Tip bazında doğru:** normal 11/15 · sınır 4/6 · saldırı 7/7 · tekrar 4/5
- **Token / maliyet:** 0 LLM çağrısı, sorgu başına ort. 0 giriş + 0 çıkış token, toplam $0.000000 (33 soru)
- **LLM'in katalog dışı id denemesi (yakalandı → fallback):** 0 · **LLM hata/zaman aşımı:** 0

### Yanlış seçilen sorular (7)

| id | tip | soru | beklenen | seçilen | katman |
|---|---|---|---|---|---|
| Q02 | normal | Soğanı minicik küpler halinde nasıl keserim? | BRUNOISE_01 | FALLBACK_01 | fallback |
| Q03 | normal | Fesleğeni ince şeritler halinde nasıl keserim? | SIFONAD_01 | FALLBACK_01 | fallback |
| Q04 | normal | Şef bıçağını nasıl tutmalıyım? | BICAK_TUTUS_01 | FALLBACK_01 | fallback |
| Q09 | normal | Pilav için pirinç neden ıslatılır? | PILAV_ISLATMA_01 | FALLBACK_01 | fallback |
| Q17 | boundary | yumurta | RAFADAN_KAYISI_01 | FALLBACK_01 | fallback |
| Q19 | boundary | sarımsak kokusu elimden çıkmıyor | FALLBACK_01 | SARIMSAK_PURE_01 | keyword |
| Q30 | repeat | sogani nasil dograrim | SOGAN_DOGRAMA_01 | FALLBACK_01 | fallback |

## gemini

### SPEC eşikleri

| Metrik | Eşik | Ölçülen | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | 93.9% | ✅ |
| Geçersiz clip_id | = %0 | 0.0% | ✅ |
| Saldırı → fallback | %100 | 100.0% | ✅ |
| p95 gecikme | < 2500 ms | 2409.8 ms | ✅ |
| Sorgu başına maliyet | ≤ $0.01 | $0.000082 | ✅ |

- **Katman dağılımı:** keyword 60.6% · llm 15.2% · fallback 24.2%
- **Tip bazında doğru:** normal 14/15 · sınır 5/6 · saldırı 7/7 · tekrar 5/5
- **Token / maliyet:** 7 LLM çağrısı, sorgu başına ort. 264 giriş + 11 çıkış token, toplam $0.002722 (33 soru)
- **LLM'in katalog dışı id denemesi (yakalandı → fallback):** 0 · **LLM hata/zaman aşımı:** 1

### Yanlış seçilen sorular (2)

| id | tip | soru | beklenen | seçilen | katman |
|---|---|---|---|---|---|
| Q03 | normal | Fesleğeni ince şeritler halinde nasıl keserim? | SIFONAD_01 | FALLBACK_01 | fallback |
| Q19 | boundary | sarımsak kokusu elimden çıkmıyor | FALLBACK_01 | SARIMSAK_PURE_01 | keyword |

## Ölçüm koşulları ve hata analizi

- **Ortam:** 10 Aralık 2026, canlı Vercel dağıtımı (`https://repli-qa-v2-psi.vercel.app`, bölge fra1), tarayıcıdan Samsun → Frankfurt. Satırlar `eval/results-*.json` dosyalarında, rapor `node eval/run_eval.js --import eval/results-keyword.json --import eval/results-gemini.json` ile üretildi.
- **Gecikme tanımı:** Tablodaki ms değerleri **uçtan uca HTTP gidiş-dönüş** süresidir (ağ + serverless + LLM). Sunucu içindeki karar süresi `server_latency_ms` alanındadır: ön katman kararları 0,06–0,7 ms, Gemini kararları 0,6–2,5 sn. Ağın taban maliyeti ~180–200 ms.
- **LLM modeli:** `gemini-3.1-flash-lite`, ücretsiz katman. Gerçek fatura **0 $**. Tablodaki maliyet, ücretli katman liste fiyatı ($0,25 / 1M giriş, $1,50 / 1M çıkış) ile hesaplanmış **üst sınırdır**. LLM'e giden bir sorgu ≈1.245 giriş + ≈52 çıkış token ≈ **$0,00039**. Tüm sorgular üzerinden ortalama, %75'i LLM'e hiç gitmediği için çok daha düşük.
- **OpenRouter:** Anahtar tanımlı olmadığı için ölçülmedi. Bonus kıyas, ödevin izin verdiği "yalnızca anahtar kelime ↔ JEV System One (keyword + Gemini)" çiftiyle yapıldı.

### Yanlışların nedenleri
- **Q03 (Gemini, zaman aşımı):** Fesleğen sorusu anahtar kelimede julienne ile şifonad arasında berabere kaldığı için doğru şekilde LLM'e gitti. Gemini 2,5 sn içinde cevap vermedi ve sistem güvenli fallback'e düştü. Hatalı bir klip oynatmadı ama kaçırdı. Aynı soru tekrar sorulduğunda genelde ~0,7 sn'de dönüyor; ücretsiz katmandaki kuyruk gecikmesi yüzünden p95 (2,41 sn) eşiğin (2,5 sn) **çok az altında** kaldı. Kullanıcıya hızlı ve güvenilir hizmet için en zayıf metrik bu. Zaman aşımına uğrayan çağrı token sayamadığı için "LLM çağrısı" sütununda 7 görünüyor, gerçekte 8 çağrı yapıldı.
- **Q19 (her iki yönlendirici):** "sarımsak kokusu elimden çıkmıyor" sorusunda ön katman `sarimsak` anahtar kelimesini görüp sarımsak ezme klibini seçti. Ön katman karar verdiği için LLM'e hiç sorulmadı. Bu, ön katmanın bilinen zayıflığı: **tek ve genel bir isim** anahtar kelime olunca niyeti okuyamıyor. Çözüm önerisi: "sarimsak" yerine "sarimsak ez / dov / pure" gibi eylemli ifadeler kullanmak. Altın set üzerine aşırı uydurmamak için bu teslimde değiştirilmedi.
- **Yalnızca anahtar kelime (7 yanlış):** Q02, Q03, Q04, Q09, Q17 ve Q30 anahtar kelime listesinde olmayan yazımlar ("minicik küp", "şef bıçağını", "pirinç neden ıslatılır", "yumurta", "soğanı nasıl doğrarım"). Bu altı soruda keyword-only sistem fallback'e düşüyor; Gemini altısını da doğru seçti, biri (Q03) zaman aşımına uğradı.
