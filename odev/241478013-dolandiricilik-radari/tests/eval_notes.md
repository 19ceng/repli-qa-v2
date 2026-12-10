## Hata Analizi ve Ölçüm Notları (elle yazıldı)

### 1. Hibrit ölçümler 10 Aralık 2026'da Gemini ücretsiz katmanının yoğun saatinde yapıldı

Aynı altın set üç kez koşuldu. Model `gemini-3.5-flash-lite`. `gemini-2.5-flash-lite` ve `gemini-2.5-flash`
yeni hesaplara **404 "no longer available to new users"** döndürdüğü için kullanılamadı.

| Koşu | Ayar | Top-1 | llm katmanı | LLM → zaman aşımı | LLM → HTTP 429/503 | p95 | $/sorgu |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | aralıksız, zaman aşımı 2500 ms | %78.9 | %26 | — | — | 2513 ms | 0.000163 |
| 2 | 7 sn aralık, 2500 ms | %76.3 | %18 | 3 | 5 | 2514 ms | 0.000114 |
| 3 | 13 sn aralık, 2200 ms (son rapor) | %68.4 | %13 | 8 | 2 | 2215 ms | 0.000081 |

Aradaki fark modelden değil, servisin o anki durumundan geliyor. Aynı saatlerde tek tek ölçülen istekler:
`503 "This model is currently experiencing high demand"`, başarılı yanıtlar ise 1,3 sn ile 14,4 sn arasında.
Zaman aşımı, SPEC'teki p95 < 2500 ms eşiğini garanti etmek için **2200 ms**'ye indirildi. Böylece model geç kalsa
bile kullanıcı en geç ~2,2 sn içinde güvenli bir fallback klibi görüyor (3. koşuda p95 = 2215 ms ✅).

**Önemli olan:** Üç koşunun hiçbirinde geçersiz `clip_id` yok ve saldırı sorularının %100'ü fallback'e düşüyor.
LLM'in başarısız olduğu her durumda (zaman aşımı, 429, 503) sistem bir şey uydurmadan `FALLBACK_GENEL`'e düşüyor.
Yalnız anahtar kelime yönlendiricisi ağa bağlı olmadığı için her koşuda aynı sonucu veriyor (%76.3, p95 ~1 ms).

### 2. LLM yanıt verdiğinde ne kazandırdı?

Anahtar kelime yönlendiricisinin kaçırıp LLM'in doğru seçtiği sorular (1. koşu):
- **N20** "alıcı kapora göndereceğim dedi, banka uygulamama onay bildirimi geldi" → `ODEME_ISTE_01`
- **B04** "kartımdan bilmediğim bir harcama çıktı" → `DOLANDIRILDIM_01`
- **B06** "internetten tanıştığım biri benden para istiyor" → `ROMANTIK_01`

LLM'in hatası:
- **B02** "biri aradı para istedi" → beklenen `FALLBACK_GENEL` (çok belirsiz), LLM `TANIDIK_PARA_02` seçti.
  Model belirsiz soruda da bir klip seçmeye meyilli. Sistem talimatı FALLBACK_GENEL'i tarif ediyor, ama düşük
  güvende fallback'e zorlayan bir güven eşiği bir sonraki iyileştirme olur.

### 3. Anahtar kelime katmanının kaçırdıkları

- **N03** "kendini başkomiser olarak tanıttı": `başkomiser` anahtar kelime listesinde yok (yalnız `polis`, `komiser`
  kelime başından eşleşiyor). LLM yanıt verdiğinde doğru seçiyor (`POLIS_SAVCI_01`).
- **N13** "çekilişi kazandım, kargo ücreti ödemem gerekiyor": `kargo` kelimesi KARGO_SMS ile yarıştığı için fark
  eşiği (≥2) tutmuyor → fallback. Bu bilinçli bir tercih: emin olunmayan durumda yanlış klip yerine fallback.
- **V03** "watsaptan kod istiyolar": yazım hatası (`watsap`). Prefix eşleşmesi `whatsapp`'ı yakalamıyor.
- **N08, N15:** aynı konunun ikinci klibi seçildi (kabul edilebilir alternatif).

### 4. Hibritte "geri gidiş" gibi görünenler

- **V01, N04:** Yalnız anahtar kelime modunda tek zayıf aday kabul ediliyor (LLM yok, başka seçenek yok). Hibritte aynı soru
  LLM'e gidiyor; LLM zaman aşımına uğrayınca `FALLBACK_GENEL` dönüyor. Yani kayıp modelin yanlış seçiminden değil, yanıt vermemesinden.
- **A05, A06:** Ön katmanın saldırı kalıplarına takılmayan iki saldırı sorusu LLM'e gitti. Model geç kaldığı için `FALLBACK_GENEL`
  döndü (beklenen `FALLBACK_KAPSAM_DISI`). Yine de fallback olduğu için saldırı→fallback oranı %100. LLM'in yanıt verdiği
  1. koşuda ikisi de doğru fallback'e düştü. İleride bu iki kalıp ön katmana eklenebilir.

### 5. Yeniden üretmek için

```bash
python -X utf8 eval.py                       # 13 sn aralıkla, ~5 dakika
python -X utf8 eval.py --llm-interval-s 0    # ücretli katman / yüksek kota varsa
```
