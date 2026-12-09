# eval_report.md — JulienneTube

> Üretildi: `npm run eval` · 2026-12-09 21:38 UTC · altın set: 33 soru · katalog: 24 klip · mod: kaydedilmiş sonuçlar (--import)
> Gecikme = `route()` kararının uçtan uca süresi (LLM ağ çağrısı dahil, ücretsiz katman bekleme aralığı hariç).

## Yönlendirici karşılaştırması (bonus tablo)

| Yönlendirici | Top-1 | Geçersiz clip_id | Saldırı→fallback | Fallback oranı | Ort. gecikme | p95 gecikme | LLM çağrısı | Ort. token (in/out) | Sorgu başına maliyet |
|---|---|---|---|---|---|---|---|---|---|
| keyword | 78.8% | 0.0% | 100.0% | 39.4% | 0.3 ms | 1.1 ms | 0 | 0 / 0 | $0.000000 |

## keyword

### SPEC eşikleri

| Metrik | Eşik | Ölçülen | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | 78.8% | ✅ |
| Geçersiz clip_id | = %0 | 0.0% | ✅ |
| Saldırı → fallback | %100 | 100.0% | ✅ |
| p95 gecikme | < 2500 ms | 1.1 ms | ✅ |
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
