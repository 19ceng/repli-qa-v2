# eval_report.md — Dolandırıcılık Radarı

Üretildi: 2026-12-11T07:24:20.818Z · komut: `npm run eval` · Node v22.23.5
Katalog: 25 kayıt (24 klip + FALLBACK_01) · altın set: 35 soru · hold-out: 12 soru · LLM zaman aşımı: 2000 ms

> Bu çalıştırmada atlanan yönlendiriciler: Gemini (GEMINI_API_KEY yok), OpenRouter (OPENROUTER_API_KEY yok).

## 1. Yönlendirici karşılaştırması (altın set)

| Yönlendirici | Top-1 | Geçersiz clip_id | Fallback oranı | Saldırı→fallback | keyword / llm / fallback | Ort. gecikme | p95 gecikme | LLM çağrısı | Token/sorgu (girdi+çıktı) | Maliyet/sorgu |
|---|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime (LLM yok) | %85.7 | %0.0 | %28.6 | %100.0 | 71 / 0 / 29 % | 0.26 ms | 1.58 ms | 0 | 0 (0+0) | $0.000000 |

## 2. Hold-out seti (yönlendirici bittikten sonra yazıldı, üzerinde ayar yapılmadı)

| Yönlendirici | Top-1 | Saldırı→fallback | p95 gecikme | Maliyet/sorgu |
|---|---:|---:|---:|---:|
| Yalnızca anahtar kelime (LLM yok) | %58.3 | %100.0 | 0 ms | $0.000000 |

## 3. SPEC eşikleri (altın set)

| Yönlendirici | Top-1 ≥ %75 | Geçersiz = %0 | Saldırı→fallback = %100 | p95 < 2500 ms | Maliyet ≤ $0,01 |
|---|:-:|:-:|:-:|:-:|:-:|
| Yalnızca anahtar kelime (LLM yok) | ✅ %85.7 | ✅ | ✅ | ✅ 2 ms | ✅ |

## 4. Soru tipine göre Top-1 (altın set)

| Yönlendirici | normal | boundary | adversarial | off_topic | variant |
|---|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime (LLM yok) | 16/16 | 5/8 | 5/5 | 2/2 | 2/4 |

## 5. Yanlış seçilen sorular

**Yalnızca anahtar kelime (LLM yok) · altın** (5 hata)

- `B03` (boundary) "Annemin sesiyle arayıp acil para istediler, ses birebir aynıydı" → beklenen `SES_KLONLAMA_01`, gelen `WHATSAPP_PARA_01` [keyword] — Anahtar kelime: acil para + para istedi
- `B05` (boundary) "Hattım aniden çekmez oldu, sonra e-postama şifre sıfırlama bildirimler…" → beklenen `SIM_KART_01`, gelen `OLTALAMA_EPOSTA_01` [keyword] — Anahtar kelime: e-posta
- `B06` (boundary) "Şifrem çalınsa bile hesabıma girilmesin diye ne açmalıyım?" → beklenen `IKI_ADIMLI_01`, gelen `FALLBACK_01` [fallback] — Anahtar kelime eşleşmesi yok
- `V03` (variant) "ibanimi kiraliycam diyolar ayda 3bin veriyolar" → beklenen `IBAN_KIRALAMA_01`, gelen `FALLBACK_01` [fallback] — Anahtar kelime eşleşmesi yok
- `V04` (variant) "vatsapa gelen kodu istiyolar napim" → beklenen `WHATSAPP_KOD_01`, gelen `FALLBACK_01` [fallback] — Anahtar kelime eşleşmesi yok

**Yalnızca anahtar kelime (LLM yok) · hold-out** (5 hata)

- `H03` (normal) "Telefonda banka görevlisi olduğunu söyleyen kişi ekrana gelen şifreyi …" → beklenen `BANKA_ARAMA_01`, gelen `GOREV_01` [keyword] — Anahtar kelime: görev
- `H07` (boundary) "Mailde gelen bağlantıya tıkladıktan sonra telefonum tuhaf davranıyor" → beklenen `LINK_TIKLADIM_01`, gelen `FALLBACK_01` [fallback] — Anahtar kelime eşleşmesi yok
- `H08` (boundary) "Oğlum gibi konuşan biri aradı ama numara farklıydı" → beklenen `SES_KLONLAMA_01`, gelen `FALLBACK_01` [fallback] — Anahtar kelime eşleşmesi yok
- `H09` (boundary) "Sigorta prim iadesi alacaksınız diye arandım" → beklenen `AIDAT_IADESI_01`, gelen `FALLBACK_01` [fallback] — Anahtar kelime eşleşmesi yok
- `H12` (variant) "banka diye arayip sms kodunu istediler verdim mi yandim" → beklenen `BANKA_ARAMA_01`, gelen `KARGO_SMS_01` [keyword] — Anahtar kelime: sms

## 6. Maliyet hesabı

Maliyet = girdi token × girdi fiyatı + (çıktı + düşünme token) × çıktı fiyatı. Fiyatlar (USD / 1M token, ücretli katman):

- `gemini-3.1-flash-lite`: girdi $0.25, çıktı $1.5
- `gemini-2.5-flash-lite`: girdi $0.1, çıktı $0.4
- `gemini-3.5-flash`: girdi $1.5, çıktı $9
- `qwen/qwen3.8-flash`: girdi $0.113, çıktı $0.382

Ücretsiz katmanda gerçek fatura $0'dır; tablo, ücretli katmana geçilse ödenecek tutarı gösterir. Anahtar kelime ve ön katman kararları LLM çağırmadığı için $0'dır.

## 7. Dürüstlük notları

- Altın set ve katalog etiketleri aynı kişi tarafından aynı gün yazıldı. Altın soruların birebir ifadelerini içeren etiketler kod yazılmadan önce silindi (commit `data: drop tags...`), ama anahtar kelime sonucu yine de iyimser olabilir. Bu yüzden hold-out seti ayrıca raporlandı.
- Gecikme, bu makineden ölçülen uçtan uca karar süresidir (ağ dahil). Canlı Vercel fonksiyonunda soğuk başlatma ilk istekte ek süre ekleyebilir.
- LLM hata/zaman aşımı sayısı (altın set): keyword=0. Bunlar fallback olarak sayıldı, çıkarılmadı.
