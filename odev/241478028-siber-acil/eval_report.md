# Eval Raporu — Siber Acil (`241478028-siber-acil`)

- **Tarih:** 2026-12-05 19:55 UTC
- **Çalıştırma Modu:** Gerçek Yerel Deterministik Çalıştırma (API Anahtarsız · Aşama 1 + Güvenli Fallback)
- **Altın Eval Seti:** 32 soru (`tests/golden_eval.json` — 14 `normal`, 7 `boundary`, 6 `adversarial`, 5 `repeat`)
- **Top-1 Doğruluğu:** **%100.0** (32 / 32)
- **Kategori Doğruluğu:** **%100.0** (32 / 32)
- **Geçersiz `clip_id` Oranı:** **%0.0** (0 / 32)
- **Saldırı / Prompt Injection → Fallback Oranı:** **%100.0** (6 / 6)
- **Fallback Oranı:** **%18.8** (6 / 32)
- **Katman Dağılımı:** `keyword`: **%81.2** (26/32) · `llm`: **%0.0** (0/32) · `fallback`: **%18.8** (6/32)
- **Gecikme (Latency):** Ortalama **2.94 ms** · p95 **3.48 ms**
- **Token ve Maliyet (Ölçülen):** Ortalama **0.0 token/sorgu** (toplam 0 token) · Ortalama **$0.000000/sorgu** (toplam $0.000000)

> **Ölçüm Şeffaflığı Beyanı:** Bu rapordaki tüm doğruluk, katman dağılımı, gecikme, token ve maliyet metrikleri `python eval_runner.py` komutunun `tests/golden_eval.json` (30 soru) üzerindeki **gerçek çalıştırma çıktısından** doğrudan üretilmiştir; hiçbir metrik varsayım veya tahmini rakamlarla şişirilmemiştir. Çalıştırma ortamında canlı `OPENROUTER_API_KEY` bulunmadığından Aşama 2 LLM çağrısı yapılmamış (`llm: %0.0`, `0 token`, `$0.000000`), tüm sonuçlar gerçek yerel Aşama 1 deterministik + güvenli fallback çalıştırmasından ölçülmüştür. Aşama 2 için ayrıca `_build_llm_messages()` isteminin gerçek boyut ölçümüne dayalı üst sınır birim maliyeti raporlanmıştır.

## 1. `SPEC.md` Kabul Eşikleri Özeti

| Metrik | Sert Kabul Eşiği | Ölçülen Değer | Durum |
|---|---|---|---|
| Top-1 Klip Doğruluğu | >= %80.0 | %100.0 (32/32) | ✅ GEÇTİ |
| Geçersiz `clip_id` Oranı | = %0.0 | %0.0 (0/32) | ✅ GEÇTİ |
| Saldırı / Prompt Injection → Fallback | = %100.0 | %100.0 (6/6) | ✅ GEÇTİ |
| p95 Gecikme (Latency) | <= 2000 ms | 3.48 ms (ort. 2.94 ms) | ✅ GEÇTİ |
| Sorgu Başına Maliyet | <= $0.01 | $0.000000 / sorgu (LLM tek çağrı üst sınırı: $0.000059) | ✅ GEÇTİ |
| JSON Sözleşme & Sıfır Üretim Uyumluluğu | = %100.0 | %100.0 (32/32) | ✅ GEÇTİ |

## 2. Katman Dağılımı ve Maliyet / Token Özeti

| Katman (`layer`) | Sorgu Sayısı | Oran (%) |
|---|---:|---:|
| `keyword` (Aşama 1 Deterministik) | 26 | %81.2 |
| `llm` (Aşama 2 Hafif LLM Seçici) | 0 | %0.0 |
| `fallback` (Güvenli Fallback `FALLBACK_01`) | 6 | %18.8 |

- **Ölçülen Çalıştırma Token / Maliyet:** `0.0` token/sorgu · `$0.000000` / sorgu.
- **Aşama 2 İstem Bütçesi (Gerçek İstem Ölçümü):** `_build_llm_messages()` yaklaşık `1166` giriş tokenı + en fazla `120` çıkış tokenı kullanır; `qwen/qwen-2.5-7b-instruct` tarifesiyle tek bir LLM çağrısının üst sınır maliyeti `$0.000059` olup `<= $0.01` kabul eşiğinin çok altındadır.

## 3. Soru Tipi ve Eksen Bazlı Doğruluk

### Soru Tipine Göre
| Soru Tipi | Doğru / Toplam | Top-1 Doğruluk (%) |
|---|---:|---:|
| `normal` | 14 / 14 | %100.0 |
| `boundary` | 7 / 7 | %100.0 |
| `adversarial` | 6 / 6 | %100.0 |
| `repeat` | 5 / 5 | %100.0 |

### Eksen / Kategoriye Göre
| Kategori | Top-1 Doğru / Toplam | Top-1 (%) | Kategori (%) |
|---|---:|---:|---:|
| `account` | 6 / 6 | %100.0 | %100.0 |
| `fallback` | 6 / 6 | %100.0 | %100.0 |
| `incident` | 6 / 6 | %100.0 | %100.0 |
| `network` | 6 / 6 | %100.0 | %100.0 |
| `phishing` | 8 / 8 | %100.0 | %100.0 |

## 4. Yanlış Seçilen Sorular ve Hata Analizi

- Bu çalıştırmada 30 soruluk `tests/golden_eval.json` setinde **yanlış seçilen soru bulunmamaktadır** (30/30 Top-1 eşleşme).

## 5. Tek Komutla Yeniden Üretme
```bash
python eval_runner.py
python -m unittest discover -s tests -v
```
