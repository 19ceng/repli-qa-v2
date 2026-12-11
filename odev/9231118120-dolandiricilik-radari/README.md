# Dolandırıcılık Radarı · repli-qa v2 (Ödev 9)

**Üretmez, seçer.** Kullanıcı başına gelen şüpheli durumu yazar ("kargonuz teslim edilemedi SMS'i
geldi", "savcıyım diyen biri aradı", "IBAN'ımı kiralamak istiyorlar"). Sistem cevap yazmaz. Gerçek
Türkçe YouTube videolarından önceden ayıklanmış **24 klipten birini** seçer ve onu kaynağın
**tam o 26–55 saniyelik aralığında** oynatır. Karar verilirken radar taraması (bekleme döngüsü)
döner. Klibin altında kaynak linki, "Neden bu klip?", kararı veren katman, gecikme ve maliyet görünür.

- Canlı uygulama: **VERCEL_URL_HERE**
- Demo video (60–90 sn): **DEMO_VIDEO_URL_HERE**
- Alan, kaynak havuzu, JSON sözleşmesi, eşikler: [SPEC.md](SPEC.md)
- Ölçülmüş sonuçlar, yanlış seçilen sorular, maliyet: [eval_report.md](eval_report.md)

Geçen hafta (Ödev 8, Phishing Kalkanı) klipler kendi ürettiğimiz animasyon kartlarıydı. Bu hafta alan
aynı kaldı (dolandırıcılık), ama içerik gerçek kaynaklardan damıtılan parçalara taşındı ve klasör
`9231118120-dolandiricilik-radari` olarak yeniden adlandırıldı (ilk commit).

## Kurulum (3 komut)

Bağımlılık yok, yalnızca Node.js 20+.

```bash
cd odev/9231118120-dolandiricilik-radari
cp .env.example .env    # GEMINI_API_KEY girin (anahtarsız da çalışır: ön katman + anahtar kelime + fallback)
npm start               # http://localhost:3000
```

| İş | Komut |
|---|---|
| Birim testleri (ağ ve anahtar gerekmez) | `npm test` |
| Eval → `eval_report.md` (altın + hold-out, yönlendirici karşılaştırması, maliyet) | `npm run eval` |
| Ücretsiz katmanda yavaş eval (rate limit için) | `npm run eval -- --delay-ms 4000` |
| Regresyon kancasını aç (bir kez) | `npm run hooks` |

## Nasıl çalışır? (JEV System One)

```
soru ─► [1a] Ön katman (deterministik, <1 ms)
          │   boş / 1 karakter / 400+ karakter          → FALLBACK_01
          │   prompt injection, "sahte SMS yaz" gibi istek → FALLBACK_01   (LLM'e hiç gitmez)
          ▼
        [1b] Anahtar kelime katmanı (Türkçe karakter katlama: "vatsap", "polsim" de normalize edilir)
          │   puan ≥ 2 ve ikinciden ≥ 1 fark → klip ✔  layer: keyword
          ▼   emin değilse
        [2] Gemini Flash-Lite seçici: istemde YALNIZCA soru + clip_id/title/tags listesi
          │   çıktı responseSchema enum ile kısıtlı: model katalog dışı bir id yazamaz
          ▼
        [3] Doğrulama: id katalogda mı? hata / 2000 ms zaman aşımı / anahtar yok → FALLBACK_01
```

- `src/engine.js`: katmanları birleştirir. Cevap nesnesinde yalnızca sözleşmedeki alanlar bulunur ve
  `clip` alanı `catalog.json` kaydının kopyasıdır. LLM'in yazdığı fazladan alanlar atılır
  (`tests/engine.nogenerate.test.js`).
- `src/prelayer.js`, `src/keyword.js`, `src/normalize.js`: deterministik katmanlar.
- `src/selectors/gemini.js` (varsayılan), `src/selectors/openrouter.js` (karşılaştırma için): enum
  kısıtlı seçiciler. `src/pricing.js`: token başına fiyatlar.
- `api/decide.js`: Vercel serverless fonksiyonu. **API anahtarı yalnızca Vercel ortam değişkenindedir**,
  tarayıcıya hiç gelmez. `scripts/serve.js` aynı fonksiyonu yerelde çalıştırır.
- `index.html`, `app.js`, `style.css`: arayüz. Klip YouTube gömme oynatıcısıyla
  `embed/<id>?start=<start_s>&end=<end_s>` olarak oynar; hiçbir video indirilmez veya yeniden yüklenmez.
  Sunucuya ulaşılamazsa tarayıcı da kataloğun fallback klibini oynatır.

## Katalog nasıl damıtıldı?

Her dolandırıcılık türü için YouTube'da Türkçe arama yapıldı (`yt-dlp "ytsearch8:<konu>"`) ve
güvenilir kanallar (Şikayetvar, Garanti BBVA, haber kanalları, siber güvenlik eğitim kanalları)
tercih edildi. Adayların Türkçe otomatik altyazıları `yt-dlp --write-auto-subs --skip-download` ile
indirildi (video indirilmedi). Küçük bir betik, altyazıda konu kelimelerinin en yoğun geçtiği 20–50
saniyelik pencereyi önerdi. Önerilen 25 aralığın tamamı zaman damgalı transkript üzerinden elle
kontrol edildi ve başlangıç/bitiş cümle sınırlarına kaydırıldı; tavsiye vermeyen, yalnızca haber
anlatan pencereler atılıp aynı videonun öğüt kısmı seçildi. `transcript` alanı bu altyazıdan alındı.
Otomatik altyazı hataları yer yer kaldı; bariz olan 4'ü elle düzeltildi ("Araz Kargo" → "Aras Kargo"
gibi). Tüm videoların gömmeye açık olduğu (`playable_in_embed`) kontrol edildi. Her klibin orijinal
linki `source_url`, kanal adı `channel` alanındadır. Altın sorulardan birebir kopyalanan etiketler
eval'den önce ayrı bir commit ile silindi.

## Regresyon: her commit'ten önce tüm takım yeşil

`.githooks/commit-msg` kancası her commit'te `npm test` çalıştırır (`npm run hooks` ile
`core.hooksPath` olarak açılır). Takım kırmızıysa commit reddedilir. Tek istisna TDD'nin kırmızı
adımıdır: mesajı `test(red):` ile başlayan **ve yalnızca `tests/` altındaki dosyaları içeren** commit'e
izin verilir. Bu yüzden `git log`'da her davranış için önce `test(red): ...`, hemen ardından onu
yeşile çeviren `feat: ...` commit'i görünür:

| Davranış | Kırmızı test commit'i | Kod commit'i |
|---|---|---|
| Katalog dışı `clip_id` / API hatası / zaman aşımı → fallback | `test(red): out-of-catalog clip_id...` | `feat: engine validates LLM clip_id...` |
| Boş, uzun, injection girdisi LLM'e gitmeden fallback | `test(red): empty, too long and injection...` | `feat: deterministic pre-layer...` |
| Üretim yasağı: cevapta yalnızca katalog kaydı | `test(red): generation ban...` | `feat: whitelist response fields...` |
| Anahtar kelime katmanı | `test(red): keyword layer...` | `feat: keyword layer...` |
| Enum kısıtlı Gemini/OpenRouter seçici | `test(red): Gemini and OpenRouter selectors...` | `feat: Gemini and OpenRouter enum selectors...` |

Kanca gerçekten işe yaradı: ilk kurulumda test komutu Node 22'de klasör argümanıyla çalışmadı ve kanca
o commit'i reddetti (bkz. AI Ajan Beyanı).

## Vercel'de yayınlama

En kısa yol Vercel CLI (Git entegrasyonu ve dal ayarı gerekmez), bu klasörün içinden:

```bash
npx vercel login                                  # tarayıcıda Vercel hesabıyla giriş
npx vercel env add GEMINI_API_KEY production      # anahtarı yapıştırın (repo'ya girmez)
npx vercel --prod                                 # sorulara Enter; çıkan *.vercel.app linki canlı link
```

İlk `npx vercel` sorularında proje kökü bu klasör olmalı (komutu klasörün içinden çalıştırınca öyle
olur), framework "Other", build komutu boş. Sonra linki gizli pencerede açıp bir normal ve bir saldırı
sorusu deneyin; ekranda `katman: keyword/llm/fallback` ve gecikme görünmelidir.

## Bilinen sınırlamalar

- Anahtar kelime katmanı bazen **emin ama yanlış** karar verir (ör. "annemin sesiyle arayıp acil para
  istediler" → `WHATSAPP_PARA_01`); bu sorular LLM'e hiç ulaşmaz. Eşik bilerek düşük tutuldu ki ucuz
  ve hızlı kalsın; bedeli `eval_report.md` §5'te listelenir.
- Altın set ve etiketler aynı gün aynı kişi tarafından yazıldı; altın skor iyimserdir. Bu yüzden
  yönlendiriciden sonra yazılan 12 soruluk `tests/holdout_eval.json` ayrıca raporlanır ve ona göre
  ayar yapılmadı.
- Gecikme ölçümü eval'i çalıştıran makineden yapılır. Vercel'de ilk istek soğuk başlatma ekleyebilir.
- YouTube `end` parametresi videoyu durdurur; bazı mobil tarayıcılarda otomatik oynatma kapalıdır ve
  oynat düğmesine basmak gerekir. Klip yine `start_s` saniyesinden başlar.
- Fallback klibi genel bir "acele + gizlilik + para/kod isteği = telefonu kapat" uyarısıdır. Alan dışı
  bir soruda (hava durumu) da bu klip oynar; bu bilinçli bir tercihtir.

## AI Ajan Beyanı

> **TASLAK: Alain kendi cümleleriyle gözden geçirip son hâlini verecek.** Maddeler bu teslimde
> gerçekten yaşanan olaylardan derlendi; yerel çalıştırma sonuçlarını (köşeli parantezler) kendisi doldurur.

- **Kullanım:** Kodlama ajanı (Claude) konu seçiminden sonra katalog damıtma betiğini, testleri,
  karar motorunu, arayüzü ve eval koşucusunu yazdı. Konu (dolandırıcılık radarı), klip seçimlerinin
  kontrolü, yerel eval, push ve Vercel yayını benim adımlarımdı. Yerelde VS Code'da Claude Code kullandım: [ne için].
- **"Testler geçti" ama gerçek API denenmemişti:** Ajanın çalıştığı ortamda Gemini anahtarı yoktu.
  Seçici testleri sahte `fetch` ile geçiyordu, bu da gerçek API'nin çalıştığını kanıtlamıyordu.
  Bunu kendi anahtarımla `npm run eval` çalıştırarak kontrol ettim: [sonuç: ör. ilk çalıştırmada ... / sorunsuz].
- **Kırmızı commit'in yakalanması:** Ajanın ilk yazdığı `npm test` komutu (`node --test tests/`)
  Node 22'de hata verdi. Ajan commit atmaya çalıştığında `commit-msg` kancası takım kırmızı olduğu için
  commit'i reddetti ve komut düzeltildi.
- **Test setine uyum:** Ajan katalog etiketlerine altın sorulardaki ifadeleri ("annemin sesi",
  "otopark", "6 haneli kod" gibi) de yazmıştı. Bunlar eval'den önce ayrı commit'le silindi ve hold-out
  seti eklendi. Altın set %85,7 iken hold-out %58,3 çıktı (yalnızca anahtar kelime); fark raporda duruyor.
- **Test dosyası değişiklikleri:** `tests/smoke.test.js` (yalnızca kurulum testi) davranış testleri
  gelince silindi. Var olan hiçbir test, geçmesi için gevşetilmedi. Tam liste PR açıklamasında.
