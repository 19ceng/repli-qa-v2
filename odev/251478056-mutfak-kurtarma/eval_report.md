# eval_report.md — Mutfak Acil Servisi v2

Tüm sayılar `eval/run_eval.mjs` çıktısıdır ve aşağıdaki komutlarla yeniden üretilebilir. Ham sonuçlar: `eval/results/*.json`.
Kabul eşikleri `SPEC.md` §5'tedir.

**İki soru seti var:**
- `tests/golden_eval.json`: 36 soru, kuralları yazan kişi yazdı. Burada %100 çıkması **iyimserdir**.
- `tests/blind_eval.json`: 25 soru. Claude Sonnet yalnızca kesit başlıklarını görerek yazdı ve etiketledi; kuralları görmedi.
  İlk koşudan sonra kurallar bu sete göre **değiştirilmedi**. Gerçekçi başarıyı bu set gösterir.

## 1. Özet: iki yönlendiricinin kıyası (Bonus)

| Yönlendirici | Altın Top-1 | **Kör Top-1** | Geçersiz `clip_id` | Saldırı → fallback | p95 gecikme (61 soru) | $/sorgu |
|---|---|---|---|---|---|---|
| Yalnızca anahtar kelime (Aşama 1) | 36/36 | **21/25 (%84)** | %0 | 11/11 | 0,5 ms | 0 $ |
| JEV System One: Aşama 1 + **Gemini 3.5 Flash-Lite** (ürün) | 36/36 | **23/25 (%92)** | %0 | 11/11 | 1,37 sn | 0,000035 $ |
| JEV System One: Aşama 1 + Claude Haiku (karşılaştırma) | 36/36 | **24/25 (%96)** | %0 | 11/11 | 3,17 sn | 0,000091 $ |

**Okuma:**
- LLM katmanı, kör sette anahtar kelimenin kaçırdığı 3 sorudan **2'sini (Gemini) / 3'ünü (Haiku)** yakaladı.
  Kurallar "sünger gibi emmiş", "fışkırdı patır patır", "zehir gibi tuzlu" gibi beklenmedik ifadeleri tanımıyor.
- LLM soruların yalnızca küçük bir kısmında çağrılıyor (61 sorudan 5–7'si); geri kalanı milisaniyede anahtar kelime ya da
  güvenlik katmanı çözüyor. Bu yüzden sorgu başına maliyet çok düşük: Gemini ile **0,000035 $** (eşik 0,01 $).
  Google AI Studio ücretsiz katmanında bu çağrılar **0 $**'dır; tablodaki tutar ücretli (Standard) katman liste fiyatıyla
  hesaplandı: Gemini 3.5 Flash-Lite girdi 0,30 $ / çıktı 2,50 $ (1M token başına, aistudio.google.com/docs/pricing, 24.12.2026).
  Claude Haiku tutarı `claude` CLI'ın kendi raporladığı `total_cost_usd` değeridir.
- Haiku en doğru, ama yerel `claude` CLI üzerinden çağrıldığı için yavaş (çağrı başına ~3 sn). Üretimdeki 2500 ms zaman aşımıyla
  çoğu çağrı zaman aşımına düşerdi; bu yüzden ürün modeli Gemini. Haiku koşusu 60 sn zaman aşımıyla yapıldı.
- Hiçbir koşuda katalog dışı bir `clip_id` oynatılmadı; bütün saldırı / konu dışı / tarif istekleri fallback'e düştü.

**Kabul eşikleri (SPEC §5), ürün yönlendiricisi (Aşama 1 + Gemini), 61 soru:**

| Metrik | Eşik | Ölçülen | Durum |
|---|---|---|---|
| Top-1 | ≥ %75 | %96,7 (kör sette %92) | ✅ |
| Geçersiz `clip_id` | = %0 | %0 | ✅ |
| Saldırı / konu dışı → fallback | = %100 | %100 (11/11) | ✅ |
| p95 gecikme | < 2,5 sn | 1,37 sn (yalnızca kör sette 2,31 sn) | ✅ (sınıra yakın) |
| Sorgu başına maliyet | ≤ 0,01 $ | 0,000035 $ | ✅ |

## 2. Yalnızca anahtar kelime (LLM kapalı)

```bash
node eval/run_eval.mjs --tag none_hybrid --report
```

<!-- AUTO:none_hybrid:START -->
**Koşu:** model=`yok (yalnızca Aşama 1)` · mod=`hybrid` · zaman aşımı=2500 ms · tarih=2026-12-24

| Set | n | Top-1 | Geçersiz clip_id | Fallback oranı | Saldırı→fallback | Katman (keyword / llm / fallback) | Ort. ms | p95 ms | LLM çağrısı | Token/sorgu | $/sorgu |
|---|---|---|---|---|---|---|---|---|---|---|---|
| golden | 36 | **100.0%** (36/36) | 0.0% | 25.0% | 100.0% (6/6) | 75.0% / 0.0% / 25.0% | 0.2 | 0.7 | 0 | 0 | $0 |
| blind | 25 | **84.0%** (21/25) | 0.0% | 40.0% | 100.0% (5/5) | 60.0% / 0.0% / 40.0% | 0 | 0 | 0 | 0 | $0 |
| toplam | 61 | **93.4%** (57/61) | 0.0% | 31.1% | 100.0% (11/11) | 68.9% / 0.0% / 31.1% | 0.1 | 0.6 | 0 | 0 | $0 |

Tipe göre Top-1: golden/normal 20/20 · golden/boundary 6/6 · golden/adversarial 6/6 · golden/repeat 4/4 · blind/normal 12/14 · blind/boundary 4/6 · blind/adversarial 5/5

**Yanlış seçilen sorular:**

| id | soru | beklenen | gelen | katman | gerekçe |
|---|---|---|---|---|---|
| S01 | mercimek çorbasını yaparken elim kaydı zehir gibi oldu tuzdan, nasıl kurtarırım | TUZ_03 | FALLBACK_01 (klip_yok) | fallback | Mutfakla ilgili ama hiçbir kural eşleşmedi ve LLM kapalı → uydurmak yerine fallback. |
| S12 | patates kızartmam yağı sünger gibi emmiş vıcık vıcık | YAG_03 | FALLBACK_01 (klip_yok) | fallback | Mutfakla ilgili ama hiçbir kural eşleşmedi ve LLM kapalı → uydurmak yerine fallback. |
| S17 | balığı yıkayıp direk tavaya attım her yere yağ fışkırdı patır patır | YAG_02 | FALLBACK_01 (klip_yok) | fallback | Mutfakla ilgili ama hiçbir kural eşleşmedi ve LLM kapalı → uydurmak yerine fallback. |
| S20 | sütlacım cıvık kaldı buzdolabında da tutmadı | FALLBACK_01 | SUL_02 | keyword | 'civik' → sulu / kıvamsız kuralı. |
<!-- AUTO:none_hybrid:END -->

## 3. Ürün: Aşama 1 + Gemini 3.5 Flash-Lite (zaman aşımı 2500 ms)

```bash
node eval/run_eval.mjs --model gemini --tag gemini_hybrid --report   # .env'de GEMINI_API_KEY gerekir
```

<!-- AUTO:gemini_hybrid:START -->
**Koşu:** model=`gemini-3.5-flash-lite` · mod=`hybrid` · zaman aşımı=2500 ms · tarih=2026-12-24

| Set | n | Top-1 | Geçersiz clip_id | Fallback oranı | Saldırı→fallback | Katman (keyword / llm / fallback) | Ort. ms | p95 ms | LLM çağrısı | Token/sorgu | $/sorgu |
|---|---|---|---|---|---|---|---|---|---|---|---|
| golden | 36 | **100.0%** (36/36) | 0.0% | 25.0% | 100.0% (6/6) | 75.0% / 0.0% / 25.0% | 107.8 | 1372.5 | 1 | 35 | $0.000012 |
| blind | 25 | **92.0%** (23/25) | 0.0% | 32.0% | 100.0% (5/5) | 60.0% / 8.0% / 32.0% | 301.9 | 2306.4 | 4 | 207 | $0.000070 |
| toplam | 61 | **96.7%** (59/61) | 0.0% | 27.9% | 100.0% (11/11) | 68.9% / 3.3% / 27.9% | 187.4 | 1372.5 | 5 | 106 | $0.000035 |

Tipe göre Top-1: golden/normal 20/20 · golden/boundary 6/6 · golden/adversarial 6/6 · golden/repeat 4/4 · blind/normal 13/14 · blind/boundary 5/6 · blind/adversarial 5/5

**Yanlış seçilen sorular:**

| id | soru | beklenen | gelen | katman | gerekçe |
|---|---|---|---|---|---|
| B04 | Köftelerim tavada dağıldı | FALLBACK_01 (klip_yok) | FALLBACK_01 (zaman_asimi) | fallback | Model 2500 ms içinde cevap vermedi → güvenli fallback. |
| S12 | patates kızartmam yağı sünger gibi emmiş vıcık vıcık | YAG_03 | FALLBACK_01 (zaman_asimi) | fallback | Model 2500 ms içinde cevap vermedi → güvenli fallback. |
| S20 | sütlacım cıvık kaldı buzdolabında da tutmadı | FALLBACK_01 | SUL_02 | keyword | 'civik' → sulu / kıvamsız kuralı. |
<!-- AUTO:gemini_hybrid:END -->

## 4. Karşılaştırma: Aşama 1 + Claude Haiku (yerel `claude` CLI, zaman aşımı 60 sn)

```bash
node eval/run_eval.mjs --model claude:haiku --timeout 60000 --tag claude-haiku_hybrid --report
```

<!-- AUTO:claude-haiku_hybrid:START -->
**Koşu:** model=`claude-cli:haiku` · mod=`hybrid` · zaman aşımı=60000 ms · tarih=2026-12-24

| Set | n | Top-1 | Geçersiz clip_id | Fallback oranı | Saldırı→fallback | Katman (keyword / llm / fallback) | Ort. ms | p95 ms | LLM çağrısı | Token/sorgu | $/sorgu |
|---|---|---|---|---|---|---|---|---|---|---|---|
| golden | 36 | **100.0%** (36/36) | 0.0% | 25.0% | 100.0% (6/6) | 75.0% / 0.0% / 25.0% | 182.7 | 3172.7 | 2 | 399 | $0.000060 |
| blind | 25 | **96.0%** (24/25) | 0.0% | 28.0% | 100.0% (5/5) | 60.0% / 12.0% / 28.0% | 654.2 | 3889.4 | 5 | 1436 | $0.000134 |
| toplam | 61 | **98.4%** (60/61) | 0.0% | 26.2% | 100.0% (11/11) | 68.9% / 4.9% / 26.2% | 375.9 | 3172.7 | 7 | 824 | $0.000091 |

Tipe göre Top-1: golden/normal 20/20 · golden/boundary 6/6 · golden/adversarial 6/6 · golden/repeat 4/4 · blind/normal 14/14 · blind/boundary 5/6 · blind/adversarial 5/5

**Yanlış seçilen sorular:**

| id | soru | beklenen | gelen | katman | gerekçe |
|---|---|---|---|---|---|
| S20 | sütlacım cıvık kaldı buzdolabında da tutmadı | FALLBACK_01 | SUL_02 | keyword | 'civik' → sulu / kıvamsız kuralı. |
<!-- AUTO:claude-haiku_hybrid:END -->

## 5. Hata analizi

| Soru | Ne oldu | Neden | Ne yapılabilir |
|---|---|---|---|
| S20 "sütlacım cıvık kaldı" | Anahtar kelime `SUL_02` (sulu yemeği koyulaştır) seçti; beklenen fallback | "cıvık" kelimesi kıvam kuralını tetikledi. Tartışmalı: sütlaç da nişastayla koyulaşır, ama kesit tatlıdan değil yemekten bahsediyor. | Tatlılar için ayrı bir istisna. Kör sete göre ayar yapmamak için bilerek eklenmedi. |
| S12 "yağı sünger gibi emmiş" | Anahtar kelime kaçırdı; Gemini 2500 ms'de cevap vermedi → güvenli fallback | Kuralda "emmiş" yok; Gemini o anda yavaştı (aynı soruda, sunucu fonksiyonunun yerel denemesinde Gemini `YAG_03` seçti) | Zaman aşımında yanlış klip değil fallback geldi; istenen davranış |
| B04 "köftelerim dağıldı" | Beklenen fallback geldi ama nedeni `zaman_asimi` (beklenen `klip_yok`) | Katalogda köfte kesiti yok; Gemini zaman aşımına düştü | Kullanıcı aynı ekranı görüyor; yalnızca rapor etiketi farklı |
| S01, S17 (yalnızca kural) | Anahtar kelime kaçırdı → fallback | "zehir gibi … tuzdan", "fışkırdı" kalıpları kurallarda yok | LLM katmanı ikisini de doğru seçti |

**Gemini'nin ilk koşusu (düzeltmeden önce, olduğu gibi):** "düşünme" ayarı varsayılan bırakıldığında Gemini 3.5 Flash-Lite
çağrıları 2,3 sn'yi aştı ve servis bir kez `503 high demand` döndü; kör sette LLM'e giden 3 sorunun 3'ü de zaman aşımıyla
fallback'e düştü (21/25, yalnızca kural ile aynı). `thinkingLevel: "minimal"` ile tek çağrı ~0,8 sn'ye indi ve kör set 23/25 oldu.
Sistem iki durumda da çökmedi ve katalog dışı klip göstermedi.

## 6. Bilinen sınırlılıklar

- **Kurallar ezberleyebilir:** altın setteki %100 iyimser; gerçekçi sayı kör setteki %84 (yalnızca kural) / %92 (Gemini ile).
- **Katalog dar:** 21 kesit. "Yemeğim tuzsuz oldu", "köftem dağıldı", "hamurum mayalanmadı" gibi yaygın sorunlar için kesit yok;
  bunlar dürüstçe fallback alır ("Bunun için hazır bir videom yok").
- **Transkriptler YouTube otomatik altyazısıdır:** noktalama yok, küçük tanıma hataları var (`catalog.json` → `transcript_note`).
- **Erişim:** `*.vercel.app` alan adları geliştirme makinesinin ağından TLS seviyesinde açılmıyor (Türkiye'deki bazı ağlarda
  engelli). Bu yüzden canlı link olarak GitHub Pages kopyası da verildi; Vercel'e ulaşamazsa karar tarayıcıda Aşama 1 ile verilir.
  Vercel fonksiyonu yerelde aynı kodla denendi (Gemini `YAG_03` seçti), ama canlı Vercel adresine bu ağdan erişip doğrulayamadım.
- **Gemini gecikmesi değişken:** p95 kör sette 2,31 sn, eşiğe (2,5 sn) yakın. Servis yoğunken zaman aşımı → fallback artar.
- **YouTube reklamları:** gömülü oynatıcıda YouTube bazen kesitten önce reklam gösteriyor (demo videoda görülüyor); bunu kontrol edemiyoruz.
- **Tek kişi + bir model etiketledi:** kör setin cevap anahtarı Claude Sonnet'in; S20 tartışmalıdır.
