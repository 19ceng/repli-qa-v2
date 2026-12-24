# Ses Acil Servisi v2

Kayıtta, mikste ya da sahnede duyduğunuz sorunu yazın; uzun bir YouTube videosunun **yalnızca o soruya karşılık gelen 10–60 saniyesi** oynasın. Sistem cevap üretmez, 38 klipten birini seçer.

- **Canlı uygulama:** https://ses-acil-servisi.vercel.app
- **Demo video:** _çekilince eklenecek_

## Kurulum

Node 22 ya da üstü yeterli; paket kurulmaz. Bu klasörde:

```bash
cp .env.example .env   # OpenRouter ya da Gemini anahtarını yazın (boş kalırsa yalnız anahtar kelime katmanı çalışır)
npm start              # http://localhost:3000
```

| Komut | İş |
|---|---|
| `npm test` | Bütün test takımı (ağ ve anahtar gerekmez) |
| `npm run eval` | Altın ve ayrılmış seti ölçer, `eval_report.md` yazar |
| `npm run eval -- --compare google/gemini-2.5-flash-lite` | İkinci modeli aynı setlerde kıyaslar |

Ücretsiz bir OpenRouter modeli için `.env` dosyasında `LLM_MODEL=nvidia/nemotron-3.5-super-vl:free` yazın. Ücretsiz katmanlarda dakika sınırına takılmamak için ölçümden önce `EVAL_DELAY_MS=2500` verin.

## Nasıl çalışır?

```
soru → ön katman → açık eşleşme varsa klip            (keyword)
                 → kararsızsa LLM, enum'dan seçer     (llm)
                 → boş, saldırı, hata ya da belirsiz  (fallback)
```

| Yer | İçerik |
|---|---|
| `SPEC.md` | Alan, kaynak havuzu, JSON sözleşmesi, eşikler |
| `catalog.json` | 38 klip ve yedek klip |
| `src/decide.js` | Karar akışı; `guard.js`, `keyword.js`, `llm.js` onun katmanları |
| `api/`, `src/server.js` | Vercel fonksiyonları ve aynı fonksiyonları çağıran yerel sunucu |
| `public/` | Arayüz |

**Üretim yasağı kodda nasıl korunuyor?** Modelden yalnızca `clip_id` ve `confidence` istenir. "Neden bu klip?" satırını da kod kurar; modelin yazdığı hiçbir metin kullanıcıya ulaşmaz. Bunu `tests/decide.test.js` içindeki "üretim yasağı" testi denetler.

## Katalog nasıl damıtıldı?

Türkçe ses eğitimi videoları 37 aramayla tarandı ve yaklaşık 40 aday videonun zaman damgalı altyazısı (`youtube-transcript-api`) çekildi. Altyazılarda tek bir soruyu baştan sona yanıtlayan bölümler okunarak seçildi, başlangıç ve bitiş cümle sınırına oturtuldu; sonuçta 23 videodan 39 aralık kaldı. `tools/aralik_dogrula.py`, her aralığın altyazısında o konunun sözcüklerini arar (39/39). Ayrıca 39 klibin tamamı gerçek YouTube oynatıcısında açılıp doğru saniyeden başladığı görüldü. **Seçimi ajan altyazı üzerinden yaptı; klipler insan tarafından baştan sona dinlenmedi.** Telif nedeniyle `transcript` alanında birebir döküm değil, klipte söylenenin kısa özeti bulunur.

## TDD ve regresyon

`tools/hooks/pre-commit`, her commit'ten önce bütün test takımını çalıştırır ve kırmızıysa commit'i durdurur. Repo kökünde bir kez açılır:

```bash
git config core.hooksPath odev/231118048-ses-acil-servisi/tools/hooks
```

Önce test yazıldığı `git log` üzerinde görünür: `test(kirmizi)` commit'i, ardından onu geçiren `feat` commit'i. Kırmızı test `todo` işaretiyle girer: gerçekten başarısız olur ve çıktıda görünür, ama takımı kırmaz. Kodu ekleyen commit işareti kaldırır; testlerin beklentileri değiştirilmez.

## Yayınlama (Vercel)

Bu klasörde `npx vercel --prod` çalıştırın, sonra Vercel projesinin ortam değişkenlerine `OPENROUTER_API_KEY` ya da `GEMINI_API_KEY` ekleyip (ücretsiz model için `LLM_MODEL` de) yeniden yayınlayın. Anahtar yalnızca sunucu fonksiyonunda okunur, tarayıcıya gitmez. Uç nokta herkese açık olduğu için anahtara düşük bir harcama sınırı koyun.

## Bilinen sınırlar

- LLM katmanı tek bir ücretsiz modelle (`nvidia/nemotron-3.5-super-vl:free`) ve bir kez ölçüldü: ayrılmış sette doğruluk %54'ten %96'ya çıktı (23/24). Varsayılan ücretli model (`qwen/qwen3-30b-a3b-instruct-2507`) ölçülmedi.
- Ücretsiz model yavaşlayabiliyor: 18 çağrının 3'ü 2 saniyelik sınırı aştı ve yedek klibe düştü. Günlük ücretsiz istek sınırı dolunca da kararsız sorular yedeğe düşer.
- Yalnız anahtar kelimeyle altın sette %100, ayrılmış sette %54 doğruluk var. İlk sayı iyimserdir: kurallar o set görülerek yazıldı. Ayrılmış sette kaçan 11 sorunun hepsi yedek klibe düştü, yanlış klip oynamadı. Ayrıntı: [eval_report.md](eval_report.md).
- Anahtar kelime katmanındaki `confidence` (0,9) sabit bir değerdir, ölçülmüş olasılık değildir.
- Video sahibi videoyu siler ya da gömmeyi kapatırsa klip açılmaz; arayüz kaynak bağlantısına yönlendirir.

## AI Ajan Beyanı

- Kaynak taraması, katalog, kod, testler, soru setleri ve bu belge **Claude Code** ile hazırlandı.
- **"Tamam" denip tamam olmayan durum:** Altyazı kontrolü 39/39 dedi, ama `FEEDBACK_NEDEN_01`'in bitişi videonun süresini aşıyordu. Bütün klipler gerçek oynatıcıda açılınca ortaya çıktı.
- **Şişkin doğruluk:** Soruları da kuralları da ajan yazdı ve altın sette %100 aldı. Önceden ayrılmış 24 soru gerçek payı gösterdi: %54.
- **Zayıf kırmızı test:** "Üretim yasağı" testi, yasak ihlal edildiği için değil, anahtar kelime katmanı henüz yazılmadığı için kırmızıydı; cevap biçimi bir önceki adımda zaten kısıtlanmıştı.
- Bu durumları ajanın kendi kontrolleri buldu. Öğrencinin kendi çalıştırmasıyla fark ettikleri: _öğrenci tarafından eklenecek_
