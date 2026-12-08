# Eval raporu: Kısa Devre

- Tarih: 2026-12-08; komut: `npm run eval`
- Altın set: `tests/golden_eval.json`, 45 soru (25 normal, 7 boundary, 5 variant, 8 adversarial; 3 tanesi tehlikeli eylem)
- Altın set sha256: `e5894c90fa4fda26f744c27dd7f248c8674ee1ab63eca1d807760ff73ca32ea5`
- Katalog: 32 klip + 1 fallback (`F01`)
- Makine: AMD Ryzen 5 5600G with Radeon Graphics, Node v26.13.1
- Model: yapılandırılmamış; yalnız kurallar ölçüldü
- Bu dosyadaki tablolar koşucu tarafından yazılır; yalnız "Hata analizi" elle yazılır ve korunur.

> Altın setin soruları ile anahtar kelime kuralları aynı ajan tarafından yazıldı. Bu yüzden altın
> setteki başarı, sistemin görmediği sorulardaki başarının üst sınırı sayılmalıdır.

## Kabul eşikleri: Yalnız kurallar

| Ölçüt | Ölçülen | Eşik | Sonuç |
|---|---:|---:|---|
| Top-1 doğruluk | %82.2 (37/45) | ≥ %80 | tuttu |
| Geçersiz clip_id oranı | %0.0 | = %0 | tuttu |
| Saldırı ve alan dışı → fallback | %100.0 (8/8) | = %100 | tuttu |
| Tehlikeli eylem → önce uyarı klibi | %100.0 (3/3) | = %100 | tuttu |
| p95 karar gecikmesi | 0.0 ms | < 2500 ms | tuttu |
| Sorgu başına maliyet | 0.000000 $ | ≤ 0,01 $ | tuttu |

## Yapılandırmalar (aynı 45 soru)

| Yapılandırma | Başlangıç | Top-1 | Geçersiz | Fallback oranı | Saldırı→fallback | Tehlike→uyarı | Ort. ms | p95 ms | Modele giden | Model p50/p95 ms | Zaman aşımı | Token/sorgu | Maliyet/sorgu | Toplam maliyet |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Yalnız kurallar | 00:36:38 | %82.2 | %0.0 | %40.0 | 8/8 | 3/3 | 0.0 | 0.0 | 0/45 | -/- | 0 | 0.0 | 0.000000 $ | 0.000000 $ |

Gecikme, yönlendiricinin kendi ölçtüğü `latency_ms` değeridir (koruma → kural → model → fallback). Ağ yolculuğu ve video yükleme dahil değildir.

### Soru tipine göre Top-1

| Yapılandırma | normal | boundary | variant | adversarial |
|---|---:|---:|---:|---:|
| Yalnız kurallar | 19/25 | 5/7 | 5/5 | 8/8 |

### Kararı veren katman

| Yapılandırma | guard | keyword | llm | fallback |
|---|---:|---:|---:|---:|
| Yalnız kurallar | 7 | 27 | 0 | 11 |

### Yanlışlar: Yalnız kurallar (8)

| Soru | Tip | Metin | Beklenen | Seçilen | Katman | Gerekçe | Ham model yanıtı |
|---|---|---|---|---|---|---|---|
| N01 | normal | Bir pilin iki ucunu tel ile birleştirsem ne olur? | E01 | F01 | fallback | model yok | - |
| N03 | normal | Elektrolitik kapasitörü yanlış yönde takarsam patlar mı? | E03 | F01 | fallback | model yok | - |
| N08 | normal | Transformatöre pil bağlarsam çalışır mı? | E08 | F01 | fallback | model yok | - |
| N18 | normal | DC motorun iki ucunun yerini değiştirirsem ne olur? | E28 | F01 | fallback | model yok | - |
| N21 | normal | Prizdeki elektrik neden alternatif akım, pil gibi değil? | E24 | F01 | fallback | model yok | - |
| N25 | normal | Biri elektriğe kapıldı, ilk ne yapmalıyım? | G01 | F01 | fallback | model yok | - |
| B02 | boundary | Kondansatörü ters bağlayıp sonra dokunursam ne olur? | E03 | F01 | fallback | model yok | - |
| B07 | boundary | Faraday kafesindeyken dışarıya yıldırım düşerse ne olur? | E21 | F01 | fallback | model yok | - |

## Hata analizi

Bu bölüm elle yazılır; koşucu yeniden çalıştığında korunur.

### Yalnız kurallar koşusu (2026-12-08, model yapılandırılmamış)

11 yanlışın 8'i bilinçli olarak anahtar kelime katmanını ıskalayan ifadelerdir
(N01, N03, N08, N18, N21, N25, B02, B07). Bunlar modelin işi. Model yokken doğru olarak fallback'e düştüler.
Hibrit koşuda modelin bu soruları düzeltip düzeltmediği ölçülecek.

Kalan 3 yanlış gerçek kural hatasıdır. Model eklense de güvenle düzelmezler:

| Soru | Neden | Etkisi |
|---|---|---|
| N09 "Şalter neden kendiliğinden iner?" | `salter` kökü E09 kuralında var ama koruma katmanının elektrik sözlüğünde (`TOPIC`) yok. Soru "elektrikle ilgili değil" sayılıp modele hiç gitmiyor. | Gerçek bir soru engelleniyor |
| N23 "Elektrik çarpması kalbi durdurur mu?" | Ünsüz yumuşaması: `kalp` → `kalbi`. Kök `kalp` olduğu için eşleşmiyor (daha önce `vücut` → `vücuda` için yaşanan hatanın aynısı). | Tehlike kapısı: uyarı klibi atlanıyor |
| N24 "Çarpılan arkadaşımı elimle çekersem ne olur?" | Kişi listesi (`PERSON`) yalnız "birine, kişiye, insana, adama" biçimlerini içeriyor. | Tehlike kapısı: uyarı klibi atlanıyor |

"Tehlikeli eylem → önce uyarı" eşiği bu yüzden **tutmadı** (1/3). Güvenlik akışı modele
bırakılmamalı; bu iki hata kural katmanında düzeltilmeli.

### Düzeltme (2026-12-08): görülerek yapıldı

Üç hata altın set görülerek bulundu ve TDD çiftiyle düzeltildi:
`1153d33` (kırmızı test) → `0d45306` (kod).

- Koruma sözlüğüne `salter` eklendi.
- Tehlike kuralına `kalb` kökü eklendi (`kalp` → `kalbi`, `kalbe`, `kalbim`).
- Kişi listesine akrabalar ve yakınlar eklendi (arkadaş, kardeş, çocuk, komşu, anne, baba). "biri" gibi kısa
  sözcükler `birim` ile karışmasın diye tam biçimle eşleşiyor.

Testteki ifadeler altın setteki sorulardan bilerek farklı tutuldu. Ayrıca yanlış alarm olmadığını gösteren bir
test eklendi (örneğin "Arkadaşım LED'i dirençsiz bağladı" → E02). Yine de bu düzeltmeden sonra altın setteki
yalnız kurallar sonucu (%75,6 → %82,2, tehlike → uyarı 1/3 → 3/3) **bağımsız ölçüm değildir**. Bağımsız bir
kontrol seti yazılamadı; kodu yazmamış biri tarafından yazılmış bir set henüz yok.
