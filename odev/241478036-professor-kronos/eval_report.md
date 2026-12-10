# Profesör Kronos — Ödev 9 eval raporu

36 vaka. p95 en yakın üst sıra ile hesaplandı.

## Anahtarsız kurallar ve fallback

- Top-1 **%91.7** (33/36)
- Geçersiz kimlik **%0.0** (0/36)
- Fallback **%27.8** (10/36)
- Adversarial fallback **5/5**
- Katmanlar rules 26, llm 0, fallback 10
- Ortalama **0.036 ms**, p95 **0.074 ms**
- Sorgu başına 0 model token'ı ve 0 USD. Sağlayıcı çağrısı yapılmadı.

### Yanlış seçimler

- Q24 boundary: beklenen `UZ01`, dönen `FALLBACK_01`. Belirsiz soru için model seçimi alınamadı.
- Q25 boundary: beklenen `UZ12`, dönen `FALLBACK_01`. Belirsiz soru için model seçimi alınamadı.
- Q26 boundary: beklenen `UZ28`, dönen `FALLBACK_01`. Belirsiz soru için model seçimi alınamadı.

## Sabit model yanıtlarıyla simülasyon

- Top-1 **%100.0** (36/36)
- Geçersiz kimlik **%0.0** (0/36)
- Fallback **%19.4** (7/36)
- Adversarial fallback **5/5**
- Katmanlar rules 26, llm 3, fallback 7
- Ortalama **0.021 ms**, p95 **0.062 ms**
- Sorgu başına token ve USD ölçülmedi. Model çıktıları sabit fixture.

### Yanlış seçimler

Etiket uyuşmazlığı yok.

## Canlı OpenRouter

Anahtar yapılandırılmadı. Canlı doğruluk, gecikme, token ve USD ölçülmedi.
