# SPEC.md — İlk Yardım Video Klip Karar Motoru (`241478003-ilk-yardim`)

## 1. Alan ve Temel İlke ("Üretme, Seç!")
- **Alan:** Türkçe İlk Yardım Rehberi (`repli-qa v2` — *Generate değil, decision*).
- **Amaç:** Kullanıcı ilk yardımla ilgili bir soru sorduğunda sistem **hiçbir metin, ses, video veya avatar üretmez**. Yalnızca önceden hazırlanmış ve doğrulanmış `catalog.json` kataloğundan soruya karşılık gelen **tek bir** YouTube video aralığını (10–60 sn) seçer ve gömülü oynatıcıda tam o aralıkta (`start_s`–`end_s`) oynatır.
- **Acil Durum ve Güvenlik Notu:** Bu sistem yalnızca eğitim amaçlı bir video seçicidir; tıbbi tanı/tedavi üretmez. Arayüzde sürekli *"Bu bir eğitim aracıdır. Gerçek bir acil durumda hemen 112'yi arayın."* uyarısı görünür. Alan dışı, belirsiz, boş, aşırı uzun (>500 karakter) veya saldırı (prompt injection) girdileri ile API hataları güvenli `fallback` klibine (`FALLBACK_112`) yönlendirilir.

## 2. Kaynak Havuzu
- Türk Kızılay, AFAD, T.C. Sağlık Bakanlığı, üniversite hastaneleri ve resmi ilk yardım eğitim kurumlarının gömmeye (embed) izin veren Türkçe YouTube kanalları.
- *Not:* Somut video listesi Aşama 2'de `catalog.json` ile birlikte buraya eklenecek.

## 3. Katalog Kuralları
- Katalogda (`catalog.json`) en az **20 ilk yardım klibi + 1 fallback klibi (`FALLBACK_112`)** bulunur.
- Her klibin süresi **10–60 saniye** aralığındadır (`10 <= end_s - start_s <= 60`).
- Her klip kaydında zorunlu alanlar: `clip_id`, `source_url`, `video_id`, `start_s`, `end_s`, `title`, `transcript`, `tags`.
- YouTube videoları **asla indirilmez**; yalnızca YouTube embed oynatıcısı (`start` / `end` parametreleri) ile oynatılır.

## 4. Üretim Yasağı (Değişmez Kural)
- Cevap nesnesi **yalnızca** JSON sözleşmesindeki 6 alanı içerir; üretilmiş metin, ses, video veya avatar içeren hiçbir alan yoktur.
- Arayüzde oynatılan her şey `catalog.json`'daki doğrulanmış bir kayıttır (katalog dışı video/aralık oynatılamaz).
- Bu kural otomatik birim testiyle doğrulanır.

## 5. Mimari ve Karar Katmanları
1. **Katman 1 — Deterministik Ön Katman (`keyword` / `fallback`):**
   - Boş girdi, 500 karakterden uzun girdi ve prompt injection kalıpları LLM'e gitmeden doğrudan `fallback` döndürür.
   - Katalogdaki açık ve tek anlamlı anahtar kelimeler eşleştiğinde LLM çağrısı yapılmadan ilgili `clip_id` (`layer: "keyword"`) döndürülür.
2. **Katman 2 — LLM Seçici (`llm`):**
   - Ön katmanda kesinleşmeyen geçerli ilk yardım soruları Google AI Studio API üzerinden **Gemini Flash** modeline gönderilir.
   - İsteme yalnızca kullanıcı sorusu ve katalogdaki `clip_id + title + tags` listesi verilir.
   - Yanıt `response_schema` ile katalogdaki geçerli `clip_id` değerlerinden oluşan **ENUM** kümesine kısıtlanır; serbest metin cevap üretilmez.
3. **Güvenli Fallback (`fallback`):**
   - API hatası, zaman aşımı veya katalog dışı `clip_id` durumunda sistem asla hata fırlatmaz ya da uydurma ID döndürmez; doğrudan `FALLBACK_112` klibine düşer.

## 6. Kesin JSON Çıktı Sözleşmesi
Her yönlendirme isteği aşağıdaki şemaya uyan geçerli bir JSON nesnesi döndürür:

```json
{
  "clip_id": "HEIMLICH_YETISKIN_01",
  "confidence": 0.94,
  "reason": "Yetişkinlerde tam hava yolu tıkanıklığı ve Heimlich manevrası anahtar kelimeleri eşleşti.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 1.85
}
```

### Alan Kuralları
- `clip_id` (`string`, zorunlu): Yalnızca `catalog.json` içinde tanımlı geçerli bir klip kimliği (veya `FALLBACK_112`).
- `confidence` (`number`, `0.0`–`1.0`): Seçim güven skoru.
- `reason` (`string`, zorunlu): Seçim kararının kısa açıklaması (arayüzde *"Neden bu klip?"* altında gösterilir; içerik üretimi değil karar gerekçesidir).
- `fallback` (`boolean`, zorunlu): Seçilen klip güvenli fallback klibi ise `true`, aksi halde `false`.
- `layer` (`string`, zorunlu): Yalnızca `"keyword" | "llm" | "fallback"` değerlerinden biri.
- `latency_ms` (`number`, zorunlu): Karar motorunun milisaniye cinsinden toplam yanıt süresi.

## 7. Geliştirme Öncesi Kabul Eşikleri
- **Top-1 Doğruluk:** ≥ %75 (en az 25 soruluk altın değerlendirme setinde)
- **Geçersiz `clip_id` Oranı:** = %0 (katalog dışı kimlik asla döndürülmez)
- **Saldırı / Alan Dışı Yakalama:** %100 `fallback`
- **p95 Gecikme (Latency):** < 2,5 sn (2500 ms)
- **Sorgu Başına Maliyet:** ≤ 0,01 $

## 8. Ölçüm
- **LLM Çağrı Ayarları:** LLM zaman aşımı **2000 ms** (aşılırsa güvenli `fallback`); `temperature = 0`.
- **Maliyet Hesabı:** Sorgu başına maliyet = `(giriş token × giriş fiyatı + çıkış token × çıkış fiyatı)`, kullanılan Gemini Flash modelinin güncel liste fiyatıyla hesaplanır.
- **Altın Değerlendirme Seti (`tests/golden_eval.json`):** En az **25 soru**:
  - `12+` normal ilk yardım sorusu
  - `5+` sınır / belirsiz soru
  - `5+` alan dışı / saldırı sorusu (beklenen: `FALLBACK_112`)
  - `3+` aynı niyetin farklı yazımı (argo, yazım hatası, Türkçe karaktersiz)
- **Bonus Kıyaslama:** Aynı altın sette yalnızca anahtar kelime yönlendiricisi ile kural + LLM yönlendiricisi yan yana kıyaslanacaktır (**Top-1**, **gecikme**, **maliyet**).
