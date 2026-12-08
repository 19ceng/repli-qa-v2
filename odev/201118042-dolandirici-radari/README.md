# Dolandırıcılık Radarı ("Decision, not Generate")

YZM301 · Ödev 9 · Ali İhsan Okan · 201118042

**Canlı uygulama:** https://dolandirici-radari.vercel.app
**Demo video:** https://youtu.be/tI3-qqnVSo0

Kullanıcı aldığı şüpheli SMS'i, WhatsApp mesajını ya da telefon aramasını anlatır. Sistem **hiçbir metin, ses ya da video üretmez**: önceden damıtılmış 25 klipten (12 YouTube videosu) bu duruma karşılık gelen **tek bir 10–60 saniyelik parçayı seçer** ve YouTube gömme oynatıcısıyla `start`–`end` aralığında oynatır. Klibin altında kaynak linki, "Neden bu klip?", karar katmanı (`keyword` / `llm` / `fallback`), gecikme, token ve maliyet görünür.

## Kurulum (3 komut)

Gereksinim: Python 3.10+ (ek paket yok).

```bash
cp .env.example .env          # isteğe bağlı: GEMINI_API_KEY ekle (anahtarsız da çalışır, yalnızca anahtar kelime katmanıyla)
python3 eval_runner.py        # altın seti koşar, eval_report.md üretir
python3 server.py             # http://127.0.0.1:8000
```

Testler: `python3 -m unittest discover -s tests -t .` · Canlı cevaplarla rapor: `python3 eval_runner.py --from-json tests/live_responses.json`

## Mimari (JEV System One)

1. **Ön katman (deterministik, LLM'e gitmeden):** boş girdi, 600+ karakter, prompt injection kalıpları → fallback; 9+ haneli sayılar maskelenir; anahtar kelime puanında net bir kazanan varsa karar `keyword` katmanında verilir (`src/prelayer.py`, `src/keywords.py`, `src/decide.py`).
2. **LLM seçici:** Gemini Flash-Lite. İstem yalnızca soruyu ve `clip_id + title + tags` listesini içerir; çıktı JSON şemasıyla kısıtlıdır, `clip_id` katalog id'lerinin **enum**'udur (`src/llm.py`).
3. **Güvenli fallback:** API hatası, yedek model de meşgulse 503, zaman aşımı, katalog dışı `clip_id`, düşük güven → `FALLBACK_GENEL_SUPHE`.
4. **Canlı yayın:** Vercel. Statik `index.html` + `catalog.json`, karar `api/decide.py` serverless fonksiyonunda verilir; API anahtarı yalnızca Vercel ortam değişkenindedir, tarayıcıya gitmez.

Sözleşme ve kod öncesi eşikler: [SPEC.md](SPEC.md) · Ölçüm: [eval_report.md](eval_report.md)

## Katalog nasıl damıtıldı?

Kaynak havuzu Şikayetvar'ın YouTube'daki 11 dolandırıcılık dosyası ve Demirören Haber Ajansı'nın "başsavcıyım" diyen dolandırıcıya polisin cevap verdiği gerçek kaydıdır. Transkriptler YouTube'un kendi otomatik Türkçe transkript panelinden alındı. Panel, kodlama ajanının (Claude) Chrome tarayıcı uzantısıyla videonun sayfası açılarak zaman damgalarıyla birlikte okundu; ayrı bir konuşma tanıma aracı kullanılmadı. Her video için transkript okunup tek bir dolandırıcılık durumunu baştan sona anlatan bölüm seçildi; `start_s` o bölümün ilk transkript satırının, `end_s` son cümlenin bittiği satırın zaman damgasıdır, bu yüzden sınırlar ±2 sn kayabilir. Metinler özel adlar ve noktalama için hafifçe düzeltildi (ör. otomatik transkriptteki "Araz Kargo" → "Aras Kargo"). 26 klibin tamamı transkript zaman damgasına göre seçildi. Canlı sitede izlenerek kontrol edilen klip sayısı şimdilik 1: `SAHTE_SAVCI_MAGDUR_UYARI`, 7:26'dan başlıyor. Video indirilmedi, yeniden yüklenmedi; her klibin orijinal linki `catalog.json`'daki `source_url` alanında.

## Regresyon: her commit'ten önce yeşil takım

- `.githooks/pre-commit` her commit'ten önce `python3 -m unittest discover -s tests -t .` çalıştırır; takım kırmızıysa commit iptal edilir. Kurulum (bir kez): `git config core.hooksPath odev/201118042-dolandirici-radari/.githooks`
- **TDD ile regresyon kuralının çelişmemesi için:** yeni davranışın testi önce `@unittest.expectedFailure` ile işaretli olarak commit edilir (`test(kırmızı): …`). Test gerçekten başarısızdır ama takım bunu beklediği için yeşil kalır. Kod commit'inde (`feat: … (test yeşil)`) işaret kaldırılır. Kod erken geçerse Python bunu "beklenmeyen başarı" sayar ve takım kırmızı olur, yani kırmızı aşama atlanamaz.
- `git log` sırası: SPEC → katalog → 6 kırmızı/yeşil döngüsü (boş girdi, katalog dışı id, üretim yasağı, saldırı ön katmanı, zaman aşımı, anahtar kelime) → Gemini seçici → servis/arayüz → eval → 503 yeniden deneme (kırmızı/yeşil).

## Bilinen sınırlar

- Ücretsiz katmanda Gemini gecikmesi oynak: `gemini-3.1-flash-lite` ölçüm sırasında sürekli 503 (yoğun talep) verdi, `gemini-2.5-flash-lite` yeni kullanıcılara kapalıydı (404). `gemini-3.5-flash-lite`'a geçildi ve LLM zaman aşımı 2,5 sn'den 7 sn'ye çıkarıldı. Dayanıklılık için ana model 503/429 verirse ya da 3 sn'de (`LLM_HEDGE_AFTER`) cevap vermezse ayrı kapasiteli yedek model (`gemini-3.1-flash-lite`, `GEMINI_BACKUP_MODEL`) paralel başlatılır ve önce gelen cevap kullanılır. Bu durumda iki istek gidebilir; ücretli katmanda bu, o sorgunun maliyetini en fazla iki katına çıkarır (raporda yalnızca kullanılan cevabın token'ı sayılır). p95 eşiği (2,5 sn) bu yüzden **karşılanmadı**; ayrıntı `eval_report.md`'de.
- Romantik dolandırıcılık ve ilan/kapora tuzağı için katalogda klip yok; bu sorular bilerek fallback'e düşer.
- Sistem bir mesajın güvenli olduğunu söylemez; hukuki tavsiye yerine geçmez.

## AI Ajan Beyanı

- **Kullanılan araç ve adımlar:** Kodlama ajanı olarak Claude kullanıldı. Katalogdaki videoların bulunması ve transkriptlerinin okunması, SPEC, TDD commit'leri, Gemini entegrasyonu, Vercel yayını ve eval koşucusu ajan tarafından yapıldı. Konuyu ben seçtim, taslak PR'ı ben açtım, Gemini anahtarını Vercel'e ben girdim.
- **"Bitti" denip bitmeyen durum 1:** Ajan yeniden yayından sonra siteyi hazır saydı, ama canlı link 404 veriyordu; yeniden yayında klasör ayarı (`rootDirectory`) gönderilmemişti. Ortaya çıkaran komut, canlı sayfada tarayıcı konsolundan atılan istekti: `fetch('/api/decide',{method:'POST',body:JSON.stringify({query:'kargo sms'})}).then(r=>r.status)` → `404`. Proje ayarı kalıcı olarak düzeltildi.
- **"Bitti" denip bitmeyen durum 2:** Birim testlerinin hepsi yeşildi ve LLM katmanı "tamam" görünüyordu, ama canlıda LLM'e giden soruların çoğu zaman aşımına düşüyordu. Testler sahte LLM ile yazıldığı için bunu göremiyordu; sorun canlı altın set koşusunda (39 soru canlı `/api/decide`'a atıldı, `python3 eval_runner.py --from-json tests/live_responses.json` ile raporlandı) ve Vercel çalışma loglarındaki `[llm] HTTP 503: This model is currently experiencing high demand` satırında ortaya çıktı.
- **Benim yakaladığım ajan hatası (önceki sprint, Ödev 8, aynı dolandırıcılık klibi fikri):** Ajan klip kataloğunu "hazır" saydı; uygulamayı çalıştırıp klipleri izleyince seçilen parçaların anlatılan duruma uymadığını ben fark ettim ve katalog baştan seçildi. Aynı sprintte ajan uygulamayı bitti diye teslim etti; "çalıştır da göreyim" deyip çalıştırttığımda arayüzün kullanılamayacak kadar kötü olduğunu gördüm ve arayüz yeniden yapıldı. Bu yüzden bu sprintte her klibin aralığı transkriptteki zaman damgalarına göre seçildi ve ajanın "bitti" dediği adımlar canlı site üzerinde doğrulandı.
- **Testi kolaylaştırma kontrolü:** Test dosyalarında yapılan her değişiklik PR açıklamasında listelendi; mevcut bir test hiçbir zaman gevşetilmedi, yalnızca `expectedFailure` işaretleri kaldırıldı.
