# Deprem Radarı · `repli-qa` v2 (`241478031-deprem-radar`)

> **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test (Dr. Nurettin ŞENYER)  
> **Ödev 9:** *"Decision, not Generate"* (Üretme, Seç!) · **Öğrenci No:** `241478031`

**Deprem Radarı**, deprem hazırlığı, deprem anı ve deprem sonrası sorulara soru anında hiçbir metin, ses veya video **üretmeden**; AFAD, Türk Kızılay Akademi, HAZIRIM ve eğitim kanallarının önceden damıtılmış **26 kısa (10–60 sn) YouTube video parçası + 1 güvenli fallback klibi** arasından tam karşılık gelen aralığı (`start`–`end`) seçip oynatan JEV System One uygulamasıdır.

- **Canlı Uygulama (GitHub Pages):** https://ferhatinal.github.io/repli-qa/odev/241478031-deprem-radar/
- **Demo Video (60–90 sn):** *(YouTube Liste Dışı linki eklenecektir)*

---

## Kurulum ve Çalıştırma (3 Komut)

Node.js 18+ ile harici paket kurulumu (`npm install`) gerekmeden çalışır:

```bash
cd odev/241478031-deprem-radar
npm test && npm run eval
npm start
```

Tarayıcıda açın: `http://127.0.0.1:8080/`  
*(Opsiyonel: `.env.example` dosyasını `.env` olarak kopyalayıp `GEMINI_API_KEY` veya `OPENROUTER_API_KEY` tanımlarsanız belirsiz sorularda Aşama 2 hafif LLM seçicisi de devreye girer. `.env` asla commit edilmez.)*

---

## Kataloğu Nasıl Damıttım? (Distillation)

Kaynak havuzu için önce `yt-dlp` ve `youtube-transcript-api` kullanarak AFAD, Türk Kızılay Akademi, HAZIRIM (AFAD Çocuk) ve deprem farkındalık eğitim kanallarından toplam 80 aday video taradım; yalnızca gömme oynatıcıya izin veren (`playable_in_embed: true`) ve zaman damgalı Türkçe transkripti bulunan 24 videoyu indirmeden metadata düzeyinde ayıkladım. Uzun videoların (ör. AFAD'ın 291 saniyelik "Bir deprem anında yapılması gerekenleri biliyor musunuz?" videosu ve 181 saniyelik Afet Çantası rehberi) zaman damgalı transkriptlerini okuyarak her sorunun tam cevabını veren **10–60 saniyelik** kesitleri (`start_s` – `end_s`) elle belirledim. Toplam **26 özgün klip + 1 güvenli fallback (`FALLBACK_00`)** olmak üzere 27 kaydın tamamının başlangıç–bitiş saniyesini, transkript doğruluğunu ve YouTube `embed` uyumluluğunu tek tek kontrol ettim; hiçbir video indirilip yeniden yüklenmedi, tüm klipler orijinal `source_url` ve `start`/`end` parametreleriyle gömme oynatıcıdan oynatılır.

---

## TDD ve Regresyon Testi Yöntemi

- **TDD (Sommerville 8.2):** Karar motorunun 3 temel davranışı (1: boş/uzun/saldırı girdisinin LLM'e gitmeden fallback'e düşmesi, 2: katalog dışı `clip_id` ve LLM zaman aşımında fallback, 3: üretim yasağı — cevap nesnesinde içerik alanı bulunmaması ve oynatmanın yalnızca `catalog.json`'dan gelmesi) `git log` geçmişinde önce **kırmızı test (`test(red): ...`)**, ardından **yeşil kod (`feat(router): ...`)** sırasıyla geliştirildi.
- **Regresyon Kapısı:** `hooks/commit-msg` kancası (`git config core.hooksPath odev/241478031-deprem-radar/hooks`) her normal commit öncesinde `node --test tests/` komutunu çalıştırır; test takımı kırmızıysa commit'i otomatik engeller. `test(red):` etiketli TDD commit'lerinde ise yalnızca `tests/` altına dokunulduğunu ve testin gerçekten kırmızı olduğunu doğrular.

---

## AI Ajan Beyanı

1. **Ajanı nerede kullandım?** YouTube kaynak tarama/transkript çekme yardımcı betiklerinde, `SPEC.md` şablonunun düzenlenmesinde, `src/router.js` skorlayıcı ve `index.html` sismograf bekleme döngüsü arayüzünün kodlanmasında kodlama ajanı kullandım.
2. **Ajanın "bitti / testler geçti" dediği ama gerçekte eksik kalan durumlar:**
   - İlk keşif taramasında `hayat üçgeni doğru mu` araması YouTube'dan "Bermuda Şeytan Üçgeni" gibi tamamen alakasız videolar döndürdü; ajan ham listeyi kontrol etmeden geçseydi yanlış kaynaklar kataloğa girecekti. Transkript çıktısını `Select-String` ile tarayarak gerçek AFAD kaynaklı ilgili 28 saniyelik aralığı (`JAxQpJJIWcY`, `98–126s`) elle doğruladım.
   - `eval.js` ilk çalıştırmasında `Q19` (*"evde çatlak var ilaçlarımı alıp çıkayım mı"*) sorusunun `"ilaç"` kelimesi yüzünden `HASARLI_BINA_22` yerine `CANTA_GIDA_ILAC_17` klibine gittiği görüldü; testi kolaylaştırmak yerine bu sınırı `eval_report.md` içinde dürüstçe hata olarak bıraktım.
3. **Hangi komutlarla kendim doğruladım?** `npm test` (tüm birim ve sözleşme testleri), `npm run eval` (30 soruluk altın set + maliyet ve bonus kıyaslama raporu), `git log --oneline` (TDD kırmızı→yeşil commit sırası) ve `python .github/scripts/evaluate_pr.py --dir odev/241478031-deprem-radar` (resmî CI kapısı kontrolü).
