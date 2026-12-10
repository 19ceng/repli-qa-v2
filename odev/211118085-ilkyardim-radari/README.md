# İlk Yardım Radarı · repli-qa v2 (Ödev 9)

> **Üretme, seç.** "Burnum durmadan kanıyor" yazan kullanıcıya yeni bir metin yazılmaz. Damıtılmış katalogdaki resmî kaynaklı ilk yardım videosunun **tam ilgili 10–60 saniyesi** oynatılır.

- **Canlı:** `https://<proje>.vercel.app` ← *(yayından sonra doldurun)*
- **Demo video (60–90 sn):** `<link>` ← *(doldurun)*
- **Sözleşme ve eşikler:** [`SPEC.md`](SPEC.md) · **Ölçüm:** [`eval_report.md`](eval_report.md)

## Kurulum (3 komut)

```bash
npm test                      # 1) birim + sözleşme testleri (bağımlılık yok, Node ≥ 18)
cp .env.example .env          # 2) GEMINI_API_KEY'i .env'e yazın (ücretsiz: aistudio.google.com/apikey)
npm run dev                   # 3) http://localhost:3000
```

Diğer komutlar: `npm run eval` (tam sistem raporu), `npm run eval:bonus` (iki yönlendirici kıyası), `npm run hooks` (pre-commit kancasını bir kez kurar), `python tools/distill.py` (kataloğu damıtır).

**Yayın (Vercel, ücretsiz):** Vercel'de *Add New Project* → bu repoyu seçin → **Root Directory** = `odev/<ogrenci-no>-ilkyardim-radari` → Framework: *Other* → *Environment Variables*: `GEMINI_API_KEY` → Deploy. Anahtar yalnızca `api/decide.js` içinde (sunucuda) okunur; istemciye gönderilmez.

## Mimari

```
soru ─► [1a Guard] boş / >300 karakter / injection ─────────────► FALLBACK_112  (layer: guard, 0 ms, LLM yok)
     └► [1b Keyword] TR-normalize + prefix tag skoru, tek kazanan ► clip_id      (layer: keyword, ~1 ms)
     └► [2 Gemini Flash-Lite] yalnız soru + clip_id|title|tags, çıktı enum ► clip_id (layer: llm)
     └► hata / timeout 4 sn / NONE / katalog dışı id ─────────────► FALLBACK_112  (layer: fallback)
arayüz ◄─ yalnızca clip_id ─► catalog.json'dan video_id + start_s/end_s → youtube-nocookie embed ?start=&end=
```

| Dosya | Görev |
|---|---|
| `src/guard.js` | Aşama 1a, deterministik kapı |
| `src/keyword.js`, `src/normalize.js` | Aşama 1b, anahtar kelime seçici |
| `src/llm_gemini.js` | Aşama 2, `responseSchema` enum ile seçici, token ve maliyet ölçümü |
| `src/engine.js` | Katmanları birleştirir; `ALLOWED_KEYS` ile üretim yasağını uygular |
| `api/decide.js` | Vercel fonksiyonu · `index.html` arayüz · `tools/dev_server.mjs` yerel sunucu |
| `tools/distill.py` | Çevrimdışı damıtma · `eval/run_eval.mjs` eval koşucusu |

## Damıtma: katalog nasıl hazırlandı?

`tools/catalog_seed.json`'da 21 ilk yardım durumu ve 1 fallback ("112'yi arayın") tanımlı. Her durumun etiketleri, YouTube arama sorguları ve çapa kelimeleri var.

1. **Kaynak bulma:** Her durum için YouTube aramasındaki ilk 6–8 sonucu listeledik. Resmî ve kurumsal kanalları öne aldık: Türk Kızılay, MEB İlk Yardım, il sağlık müdürlükleri, AKUT, ilk yardım eğitim merkezleri.
2. **Transkript:** Otomatik transkript API'si bu ortamdan erişilemediği için videoları tarayıcıda sessiz ve 3–8 kat hızda oynattık. Ekrandaki Türkçe otomatik altyazıyı zaman damgasıyla topladık; Claude ajanı bunu tarayıcı üzerinden yaptı. Altyazısı olmayan 3 videoyu (Kızılay burun kanaması, Kızılay koma, Hızıroğlu Heimlich) eledik ve altyazılı alternatifleri seçtik.
3. **Aralık seçimi:** Transkriptte asıl uygulamanın anlatıldığı kısmı (ör. "başı hafifçe öne eğilmiş… burun kanatlarına baskı") 10–60 sn'lik bir aralık olarak işaretledik. Tek bir Kızılay videosundan iki klip çıktı: zehirlenme 27–57. sn, yanık 57–85. sn.
4. **Transkript temizliği:** Otomatik altyazıdaki bariz yazım hataları düzeltildi; anlam değiştirilmedi.
5. **Kontrol:** 21 videonun hepsinin gömülebildiği (`oembed` = 200) doğrulandı. Aralıkların hepsi altyazı metniyle eşleştirildi. Gözle izleyerek onaylanan klipler `"verified": true` yapılır: **__/22** *(izledikçe doldurun)*.

Aralıklar seed'de `override` olarak kayıtlı; `python tools/distill.py` aynı kataloğu yeniden üretir. YouTube erişimi olan bir makinede, yeni bir durum için altyazıdan otomatik aralık da önerir. Telif gereği videolar yalnızca gömme oynatıcıyla (`youtube-nocookie.com/embed/<id>?start=&end=`) orijinal kanaldan oynatılır; her klibin `source_url`'i katalogdadır.

## Test: TDD ve regresyon

**TDD sırası.** `git log --oneline` geçmişinde her davranış için önce `test(red):` commit'i, hemen ardından `feat(green):` commit'i görünür:

| Davranış | Kırmızı test | Yeşil kod |
|---|---|---|
| Katalog dışı `clip_id` / API hatası / timeout → fallback | `tests/engine.fallback.test.js` | `src/engine.js` |
| Boş, uzun ve injection girdisi LLM'e gitmeden fallback'e düşer | `tests/engine.guard.test.js` | `src/guard.js` |
| **Üretim yasağı:** cevapta katalog dışı içerik alanı yok | `tests/engine.nogen.test.js` | `ALLOWED_KEYS` |
| Keyword katmanı, beraberlikte LLM | `tests/engine.keyword.test.js` | `src/keyword.js` |
| Gemini enum şeması, istem içeriği, maliyet | `tests/llm_gemini.test.js` | `src/llm_gemini.js` |
| Altın set N04 regresyonu (bebek ↔ yetişkin) | `tests/regression_n04.test.js` | seed etiketleri |

**Regresyon kapısı.** `.githooks/pre-commit` her commit'ten önce **tüm** takımı (`npm test`) koşturur; kırmızıysa commit iptal edilir. Kurulum: `npm run hooks` (`core.hooksPath` bu klasörün `.githooks`'una ayarlanır).

**Tek bilinçli istisna:** TDD'nin "kırmızı" adımı. Bu commit'lerin mesajı `test(red):` ile başlar ve `--no-verify` ile atılır. Her `test(red)` commit'inin hemen ardından yeşil commit gelir ve sonraki hiçbir commit kırmızı takımla atılmaz.

Doğrulama: `git rebase -x "npm test" --root` ile her commit tek tek yeniden test edilebilir. Yalnızca `test(red)` commit'leri kırmızı çıkar.

## AI ajan beyanı

- **Kullanılan ajan:** Claude (Anthropic). SPEC taslağını, motoru, testleri, eval koşucusunu, damıtma betiğini ve arayüzü ajanla birlikte yazdık. Alan seçimi, kataloğun elle doğrulanması, Vercel yayını ve demo bizde.
- **"Testler geçti" dendiği ama gerçekte geçmediği an:** İlk `npm test` betiği `node --test tests/` idi. Bu, Node 22'de klasörü bulamıyor ve takımı hiç koşturmuyordu. Pre-commit kancası ilk yeşil commit'i **reddedince** fark ettik ve `node --test` olarak düzelttik. Dal henüz push edilmemişti; düzeltmeyi ilk commit'e de yansıttık, böylece SPEC commit'i yeşil kaldı.
- **Arayüz hatası:** Ajanın "arayüz hazır" dediği sürümde bekleme sırasında boş meta kutusu görünüyordu: CSS `display:grid`, `hidden` niteliğini eziyordu. Bunu Playwright ekran görüntüsüyle yakaladık.
- **Testlerin göremediği yer:** Birim testleri bir klibin *doğru saniyeyi* gösterip göstermediğini bilemez. Ajanın ilk seçtiği Kızılay burun kanaması videosunda altyazı yoktu; Kızılay yanık videosu ise soğuk su ile soğutmadan hiç bahsetmiyordu. Bu ikisini altyazıyı okuyarak fark ettik ve değiştirdik. Kalan aralıkları izleyerek onaylıyoruz.
- **Test dosyası değişiklikleri:** Mevcut testler kolaylaştırılmadı. Sonradan yalnızca `tests/regression_n04.test.js` (yeni) ve `tests/golden_eval.json` (ilk sürüm) eklendi; PR açıklamasında da listelendi.
