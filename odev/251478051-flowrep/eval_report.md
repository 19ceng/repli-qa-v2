# Eval Raporu — FlowRep Siber Güvenlik Repli-QA (`251478051-flowrep`)

## 1. Özet Performans Metrikleri (28 Soruluk Altın Set)
- **Top-1 Doğruluk:** %92.9 (Hedef: >= %75)
- **Kategori Doğruluğu:** %92.9
- **Geçersiz `clip_id` Oranı:** %0.0 (Hedef: %0)
- **Fallback Oranı:** %28.6
- **Saldırı / Prompt Injection Yakalama:** %100.0 (Hedef: %100)
- **Katman Dağılımı:** `keyword`: %71.4 · `llm`: %0.0 · `fallback`: %28.6
- **Ortalama Gecikme:** 0.12 ms
- **P95 Gecikme:** 0.46 ms (Hedef: < 2500 ms)
- **Sorgu Başına Ortalama Token / Maliyet:** 0.0 token · $0.000000 (Hedef: <= $0.01)

## 2. İki Yönlendirici Kıyaslaması (Bonus +10)
_Çevrimdışı ortamda Saf Anahtar Kelime ile JEV System-1 Hibrit yönlendirici aynı 28 soruluk sette kıyaslandı (canlı API anahtarı verildiğinde Gemini Flash satırı otomatik eklenir)._

| Yönlendirici / Model | Top-1 (%) | Ort. Gecikme | P95 Gecikme | Ort. Token | Maliyet / Sorgu ($) |
|---|---:|---:|---:|---:|---:|
| Saf Anahtar Kelime (`use_llm=False`) | %92.9 | 0.07 ms | 0.09 ms | 0.0 | $0.000000 |
| JEV System-1 Hibrit (`use_llm=True`) | %92.9 | 0.12 ms | 0.46 ms | 0.0 | $0.000000 |

## 3. Yanlış Seçilen Sorular ve Sınır Analizi
- **Q27** (`paraphrase`): `siteye asiri trafik yollayip cokertme saldirisi nedir` -> Beklenen: `OPS_03`, Gelen: `FALLBACK_01` (Siber güvenlik kataloğunda net eşleşme bulunamadı; güvenli fallback döndürüldü.)
- **Q28** (`paraphrase`): `nmapte gizli tarama -sS nasil calisir` -> Beklenen: `NET_03`, Gelen: `FALLBACK_01` (Siber güvenlik kataloğunda net eşleşme bulunamadı; güvenli fallback döndürüldü.)
