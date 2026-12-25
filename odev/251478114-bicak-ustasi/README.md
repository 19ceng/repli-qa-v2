# Bıçak Ustası

Kesim sorunu yaz, videonun tam o anını izle. Metin, ses veya görüntü **üretmez**: 28 kliplik katalogdan birini **seçer**.

- **Canlı link:** https://sponys41.github.io/repli-qa-v2/odev/251478114-bicak-ustasi/
- **Demo videosu:** _(eklenecek)_

![Klip ekranı](ekranlar/klip.png)
_Ekran görüntüsü testten alındı, YouTube oynatıcısının yerinde test kutusu var._

## Kurulum

```bash
npm start       # http://localhost:4200, bağımlılık yok
npm test        # 6 birim test
npm run eval    # altın set, eval_report.md üretir
```

LLM katmanı için `.env.example` içindeki değişkenleri tanımla: `node --env-file=.env src/yerel.mjs`.

**Vercel:** proje kökü olarak bu klasörü seç, `LLM_URL`, `LLM_MODEL`, `LLM_ANAHTAR` değişkenlerini Vercel ayarlarına gir. Anahtar yalnızca `api/sec.mjs` içinde, sunucuda okunur. GitHub Pages'te de açılır, orada LLM katmanı olmadan çalışır.

## Karar akışı

```
soru ─> ön eleme (boş, uzun, saldırı) ─> anahtar kelime puanı ─> LLM (enum: clip_id) ─> klip
             └──────────────── yedek klip <─────────────── hata, süre, düşük güven, uydurma kimlik
```

Az klipte geçen etiket daha çok puan alır. "Dilim", "kaç", "top" gibi genel sözcükler yalnızca yanlarında ürün veya teknik adı varsa sayılır; bu yüzden "Python'da liste nasıl dilimlenir?" yedeğe düşer.

## Katalog nasıl damıtıldı

Kaynak, 30 videoluk bir üniversite serisi. 22 videonun YouTube konuşma metni zaman damgalarıyla tarayıcıdan okundu ve aralıklar söylenen cümleye göre belirlendi. Örneğin tek bir portakal videosundan üç ayrı klip çıktı: kabuk rendesi (0.00-0.34), soyma (0.30-1.15), zarsız dilim (1.13-1.44). `transcript` alanı birebir döküm değil, kısa özettir. **Aralıklar konuşma metnine göre seçildi, klipler henüz bir insan tarafından tek tek izlenmedi.**

## Sonuç

LLM kapalıyken Top-1 **28/33 (%84,8)**, geçersiz kimlik %0, saldırı ve alan dışı 7/7 yedek. Ayrıntı: [eval_report.md](eval_report.md).

- Zayıf nokta sınır soruları: 4/8. Beş hatanın hepsinde sistem yanlış klip seçmedi, yedeğe düştü. Bu soruları LLM katmanının çözmesi bekleniyor.
- **LLM katmanı gerçek bir modelle henüz ölçülmedi.** Kod ve hata yolları sahte modelle test edildi. Anahtar tanımlanınca `npm run eval` iki yönlendiriciyi yan yana kıyaslar.
- Altın set motordan önce yazıldı (`git log`), ama katalog etiketleriyle aynı oturumda ve aynı yazar tarafından hazırlandı. Başka birinin yazacağı sorularda sonuç daha düşük olabilir.

## Regresyon yöntemi

Her commit'ten önce `npm test` çalıştırıldı. "kırmızı:" ile başlayan commit'ler TDD gereği bilerek kırmızıdır, hemen ardından yeşili gelir. Yerelde otomatikleştirmek için:

```bash
printf '#!/bin/sh\ncd odev/251478114-bicak-ustasi && npm test\n' > ../../.git/hooks/pre-commit && chmod +x ../../.git/hooks/pre-commit
```

Tarayıcı testi: `npm i --no-save playwright && npx playwright install chromium && node tests/tarayici.mjs`

## AI ajan beyanı

- Katalog, kod, testler ve bu belge Claude ile hazırlandı.
- Testler bir hatayı yakaladı: "bilemedim" sözcüğü "bileme" etiketine takılıp keskin bıçak klibini açıyordu. Hata test kolaylaştırılarak değil, etiketin genel sözcüklere alınmasıyla düzeltildi.
- İlk eval sonucu %84,8 idi. Kalan 5 hatayı kapatmak için etiket eklenmedi, çünkü bu altın sete ezber olurdu.
