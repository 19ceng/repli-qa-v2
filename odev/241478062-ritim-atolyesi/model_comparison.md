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
