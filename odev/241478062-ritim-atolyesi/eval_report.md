# Ritim Atölyesi · değerlendirme

27 soru. Tek süreçte yönlendirme süresi ölçüldü. Sesin indirilmesi ve çalma süresi hariçtir.

| Yönlendirici | Top-1 | Geçersiz ID | Fallback | Keyword / LLM / fallback | Ort. ms | p95 ms | Token/soru | USD/soru |
|---|---:|---:|---:|---|---:|---:|---:|---:|
| Anahtar kelime | 92.6% | 0.0% | 44.4% | 55.6% / 0.0% / 44.4% | 0.259 | 0.994 | 0.00 | 0.000000 |
| JEV hibrit | 92.6% | 0.0% | 44.4% | 55.6% / 0.0% / 44.4% | 0.108 | 0.212 | 0.00 | 0.000000 |

Bu koşuda API anahtarı tanımlı değildi. Hibrit sütunu modelin erişilemediği koşulu ölçer. Sıfır token ve maliyet gönderilen API isteği olmamasından kaynaklanır.

## Anahtar kelime

Gönderilen API isteği: 0.

- Metronomun tıkları giderek sıklaşıyor, buna ne denir? → yardim (beklenen hizlan)
- uclemeyi acarmisin → yardim (beklenen ucle)

## JEV hibrit

Gönderilen API isteği: 0.

- Metronomun tıkları giderek sıklaşıyor, buna ne denir? → yardim (beklenen hizlan)
- uclemeyi acarmisin → yardim (beklenen ucle)


# Diferansiyel eval · Qwen CPU

Qwen2.5-0.5B-Instruct Q4_K_M, tek iş parçacıklı WebAssembly. Model yükleme hariçtir. Sonuçlar aynı 27 sorunun sıralı çalıştırılmasıyla elde edildi.

| Yönlendirici | Top-1 | Ortalama ms | p95 ms | Token/soru | API USD/soru | Geçersiz kimlik | Keyword / LLM / fallback |
|---|---:|---:|---:|---:|---:|---:|---|
| Kural | 25/27 (%92.6) | 0.4 | 0.6 | 0.0 | 0 | 0 | 55.6% / 0.0% / 44.4% |
| JEV + Qwen | 25/27 (%92.6) | 13498.9 | 17240.7 | 123.9 | 0 | 0 | 55.6% / 0.0% / 44.4% |

## Yanlış seçimler

- Kural · Metronomun tıkları giderek sıklaşıyor, buna ne denir? → yardim (beklenen hizlan)
- Kural · uclemeyi acarmisin → yardim (beklenen ucle)
- Hibrit · Metronomun tıkları giderek sıklaşıyor, buna ne denir? → yardim (beklenen hizlan)
- Hibrit · uclemeyi acarmisin → yardim (beklenen ucle)

Token ölçümü her model çağrısındaki girdi ve çıktı tokenlarını içerir. Yerel çıkarımın servis faturası sıfırdır. CPU deneyinde her çıkarımın tamamlanması beklendi. Canlı tarayıcı seçicisi için süre sınırı 2,1 saniyedir.
