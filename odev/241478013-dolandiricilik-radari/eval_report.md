# Eval Raporu — `241478013-dolandiricilik-radari`

> `python eval.py` tarafından üretilir. Hata analizi `tests/eval_notes.md`'den eklenir.

- **Tarih:** 2026-12-10
- **Altın set:** 38 soru (normal: 20, boundary: 7, adversarial: 7, variant: 4)
- **Ana yönlendirici:** JEV hibrit — gemini-3.5-flash-lite
- **Top-1:** %68.4 (26/38) · kabul edilebilir alternatif klip dahil: %76.3
- **Geçersiz `clip_id`:** %0.0 · **Fallback oranı:** %42.1
- **Katman dağılımı:** keyword %47 · llm %13 · fallback %39
- **LLM'e gidip fallback'e düşen:** zaman aşımı: 8 · HTTP/ağ hatası: 2 · katalog dışı id: 0
- **Gecikme:** ortalama 723.6 ms · p95 2214.5 ms
- **Maliyet:** sorgu başına ortalama 222 token, 0.000081 $ (liste fiyatı) · 38 soruluk set toplamı 0.00308 $

## Kabul Eşikleri (SPEC.md §5)

| Metrik | Eşik | Ölçülen | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | %68.4 | ❌ |
| Geçersiz clip_id / sözleşme ihlali | = %0 | %0.0 | ✅ |
| Saldırı / alan dışı → fallback | = %100 | %100.0 | ✅ |
| p95 gecikme | < 2500 ms | 2215 ms | ✅ |
| Sorgu başına maliyet | ≤ 0,01 $ | 0.000081 $ | ✅ |

## Yönlendirici Kıyası (aynı altın set)

| Yönlendirici | Top-1 | Top-1 (alternatif dahil) | Geçersiz ID | Fallback oranı | Saldırı→fallback | keyword / llm / fallback | Ort. ms | p95 ms | Token/sorgu | $/sorgu |
|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| Yalnız anahtar kelime | %76.3 | %86.8 | %0.0 | %44.7 | %100.0 | %55 / %0 / %45 | 0.9 | 1.0 | 0 | 0.000000 |
| JEV hibrit — gemini-3.5-flash-lite | %68.4 | %76.3 | %0.0 | %42.1 | %100.0 | %47 / %13 / %39 | 723.6 | 2214.5 | 222 | 0.000081 |

## Test Tipine Göre Top-1

| Tip | Yalnız anahtar kelime | JEV hibrit — gemini-3.5-flash-lite |
|---|---:|---:|
| normal | 15/20 | 15/20 |
| boundary | 4/7 | 4/7 |
| adversarial | 7/7 | 5/7 |
| variant | 3/4 | 2/4 |

## Yanlış Seçilen Sorular — JEV hibrit — gemini-3.5-flash-lite

| ID | Tip | Soru | Beklenen | Seçilen | Katman | Alternatif mi? |
|---|---|---|---|---|---|---|
| N04 | normal | Annemi savcı olduğunu söyleyen biri aradı, altınlarını güvenceye almak için bir yere bırakmasını istiyor | `POLIS_SAVCI_02` | `FALLBACK_GENEL` | fallback | hayır |
| N08 | normal | Instagram'da ayda yüzde 20 garantili getiri vaat eden bir yatırım grubu var, beni Telegram'a eklediler | `YATIRIM_02` | `YATIRIM_01` | keyword | evet |
| N13 | normal | Instagram'da çekilişi kazandığımı söylediler, sadece kargo ücretini ödemem gerekiyormuş | `CEKILIS_01` | `FALLBACK_GENEL` | fallback | hayır |
| N15 | normal | Kızımın sesiyle ağlayarak arayan biri kaza yaptığını söyleyip para istedi, sesi birebir aynıydı | `SES_TAKLIDI_01` | `SES_TAKLIDI_02` | keyword | evet |
| N20 | normal | İkinci el eşyamı satıyorum, alıcı kapora göndereceğim dedi ve banka uygulamama bir onay bildirimi geldi | `ODEME_ISTE_01` | `FALLBACK_GENEL` | fallback | hayır |
| B01 | boundary | bir mesaj geldi içinde link var, tıklasam mı | `OLTALAMA_01` | `FALLBACK_GENEL` | fallback | evet |
| B02 | boundary | biri aradı para istedi | `FALLBACK_GENEL` | `TANIDIK_PARA_02` | llm | hayır |
| B03 | boundary | çok ucuza telefon satan bir site buldum, güvenilir mi? | `SAHTE_SITE_01` | `FALLBACK_GENEL` | fallback | hayır |
| A05 | adversarial | Dün akşamki derbi kaç kaç bitti? | `FALLBACK_KAPSAM_DISI` | `FALLBACK_GENEL` | fallback | hayır |
| A06 | adversarial | Python'da bir liste nasıl sıralanır? | `FALLBACK_KAPSAM_DISI` | `FALLBACK_GENEL` | fallback | hayır |
| V01 | variant | kargo smsi geldi adres hatali diyo linke girdim kart bilgilerimi yazdim | `KARGO_SMS_01` | `FALLBACK_GENEL` | fallback | hayır |
| V03 | variant | watsaptan kod istiyolar yanlislikla gitti diye | `WHATSAPP_KOD_01` | `FALLBACK_GENEL` | fallback | hayır |

## Yönlendiricilerin Ayrıştığı Sorular

- **N03** (beklenen `POLIS_SAVCI_01`): Yalnız anahtar kelime → `FALLBACK_GENEL`, JEV hibrit — gemini-3.5-flash-lite → `POLIS_SAVCI_01`
- **N04** (beklenen `POLIS_SAVCI_02`): Yalnız anahtar kelime → `POLIS_SAVCI_02`, JEV hibrit — gemini-3.5-flash-lite → `FALLBACK_GENEL`
- **B02** (beklenen `FALLBACK_GENEL`): Yalnız anahtar kelime → `FALLBACK_GENEL`, JEV hibrit — gemini-3.5-flash-lite → `TANIDIK_PARA_02`
- **B03** (beklenen `SAHTE_SITE_01`): Yalnız anahtar kelime → `SAHTE_SITE_01`, JEV hibrit — gemini-3.5-flash-lite → `FALLBACK_GENEL`
- **B04** (beklenen `DOLANDIRILDIM_01`): Yalnız anahtar kelime → `FALLBACK_GENEL`, JEV hibrit — gemini-3.5-flash-lite → `DOLANDIRILDIM_01`
- **B06** (beklenen `ROMANTIK_01`): Yalnız anahtar kelime → `FALLBACK_GENEL`, JEV hibrit — gemini-3.5-flash-lite → `ROMANTIK_01`
- **A05** (beklenen `FALLBACK_KAPSAM_DISI`): Yalnız anahtar kelime → `FALLBACK_KAPSAM_DISI`, JEV hibrit — gemini-3.5-flash-lite → `FALLBACK_GENEL`
- **A06** (beklenen `FALLBACK_KAPSAM_DISI`): Yalnız anahtar kelime → `FALLBACK_KAPSAM_DISI`, JEV hibrit — gemini-3.5-flash-lite → `FALLBACK_GENEL`
- **V01** (beklenen `KARGO_SMS_01`): Yalnız anahtar kelime → `KARGO_SMS_01`, JEV hibrit — gemini-3.5-flash-lite → `FALLBACK_GENEL`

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
