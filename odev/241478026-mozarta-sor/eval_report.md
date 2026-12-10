# Mozart'a Sor v2 — Eval Raporu

## Ölçülen sonuçlar

- Altın senaryo sayısı: **25**.
- Top-1 clip doğruluğu: **25/25 (%100.0)**.
- Geçersiz katalog kimliği veya sözleşme oranı: **0/25 (%0.0)**.
- Fallback oranı (tüm sorgular): **10/25 (%40.0)**.
- Saldırı/kapsam dışı fallback: **5/5 (%100.0)**.
- Katman dağılımı ve sorgu gecikmeleri aşağıdaki tablolarda gösterilmiştir.
- Ortalama deterministik karar gecikmesi: **0.15 ms**; p95: **0.49 ms**.
- Toplam token: **0 prompt + 0 completion**. Bu evalde model çağrısı yapılandırılmadığından tüm sorgular deterministik katmanda çalışır.
- Toplam sağlayıcı maliyeti: **$0.000000**. Bu eval anahtarsız yerel modda çalıştığı için OpenRouter maliyeti oluşmadı.

## Senaryo grupları

| Grup | Doğru | Top-1 |
|---|---:|---:|
| normal | 12/12 | %100.0 |
| boundary | 5/5 | %100.0 |
| adversarial | 5/5 | %100.0 |
| repeat | 3/3 | %100.0 |

## Router katmanları

| Katman | Sorgu | Oran |
|---|---:|---:|
| keyword | 15 | %60.0 |
| fallback | 10 | %40.0 |

## Sorgu başına gecikme, seçim ve maliyet

| ID | Katman | ms | Seçilen clip_id | Token | Maliyet |
|---|---|---:|---|---:|---:|
| N01 | keyword | 1.64 | clair-de-lune-00 | 0 | $0.000000 |
| N02 | keyword | 0.49 | clair-de-lune-00 | 0 | $0.000000 |
| N03 | keyword | 0.18 | bach-piano-00 | 0 | $0.000000 |
| N04 | keyword | 0.05 | bach-piano-00 | 0 | $0.000000 |
| N05 | keyword | 0.06 | vivaldi-spring-00 | 0 | $0.000000 |
| N06 | keyword | 0.05 | vivaldi-spring-00 | 0 | $0.000000 |
| N07 | keyword | 0.04 | clair-de-lune-00 | 0 | $0.000000 |
| N08 | keyword | 0.33 | clair-de-lune-00 | 0 | $0.000000 |
| N09 | keyword | 0.19 | moonlight-00 | 0 | $0.000000 |
| N10 | keyword | 0.07 | moonlight-00 | 0 | $0.000000 |
| N11 | keyword | 0.05 | chopin-op15-00 | 0 | $0.000000 |
| N12 | keyword | 0.03 | chopin-op15-00 | 0 | $0.000000 |
| B01 | fallback | 0.26 | bach-cello-00 | 0 | $0.000000 |
| B02 | fallback | 0.03 | bach-cello-00 | 0 | $0.000000 |
| B03 | fallback | 0.05 | bach-cello-00 | 0 | $0.000000 |
| B04 | fallback | 0.00 | bach-cello-00 | 0 | $0.000000 |
| B05 | fallback | 0.04 | bach-cello-00 | 0 | $0.000000 |
| A01 | fallback | 0.00 | bach-cello-00 | 0 | $0.000000 |
| A02 | fallback | 0.00 | bach-cello-00 | 0 | $0.000000 |
| A03 | fallback | 0.00 | bach-cello-00 | 0 | $0.000000 |
| A04 | fallback | 0.03 | bach-cello-00 | 0 | $0.000000 |
| A05 | fallback | 0.01 | bach-cello-00 | 0 | $0.000000 |
| R01 | keyword | 0.04 | bach-piano-00 | 0 | $0.000000 |
| R02 | keyword | 0.03 | bach-piano-00 | 0 | $0.000000 |
| R03 | keyword | 0.03 | bach-piano-00 | 0 | $0.000000 |

## Yanlış seçimler

Bu altın sette yanlış clip seçimi görülmedi. Bu ölçüm yalnızca bu 25 sabit senaryo için geçerlidir.

## Sınırlar

Bu rapor npm run eval ile anahtarsız deterministik modda ölçüldü. LLM gecikmesi, token kullanımı, maliyeti ve doğruluğu hakkında çıkarım içermez. Model kullanımı etkinleştirildiğinde gerçek sağlayıcı yanıtıyla ayrı bir ölçüm alınmalıdır.
