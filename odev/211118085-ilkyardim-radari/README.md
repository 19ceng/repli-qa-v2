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

`tools/catalog_seed.json` 21 ilk yardım durumu ve 1 fallback ("112'yi arayın") tanımlar. Her durumun etiketleri, YouTube arama sorguları ve transkriptte aranacak **çapa kelimeleri** vardır (ör. burun kanaması → "öne, eğ, sık, bastır").

`tools/distill.py` adımları:
1. **yt-dlp** ile her sorgu için ilk 6 videonun metadata'sını çeker; hiçbir video indirilmez.
2. **youtube-transcript-api** ile Türkçe (otomatik) altyazıyı alır.
3. Çapa kelimelerinin en yoğun geçtiği 15–55 sn'lik pencereyi bulur.
4. Kızılay, Sağlık Bakanlığı, 112, hastane ve üniversite kanallarına bonus puan verir.
5. Sonucu `start_s`, `end_s` ve pencerenin transkriptiyle `catalog.json`'a yazar.

Ardından `tools/distill_report.md`'deki her linki **elle izledik**: **__/21** klip ilk denemede doğruydu. **__** klipte aralık ya da video `override` ile elle düzeltildi. Elle doğrulanan klipler `"verified": true` işaretlidir. *(Sayıları doldurun.)* Telif gereği videolar yalnızca gömme oynatıcıyla, orijinal kanaldan oynatılır; her klibin `source_url`'i katalogdadır.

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
- **Testlerin göremediği yer:** Birim testleri bir klibin *doğru saniyeyi* gösterip göstermediğini bilemez. Damıtma betiği "tamam" dese de klipleri tek tek izleyerek doğruladık (bkz. damıtma bölümü).
- **Test dosyası değişiklikleri:** Mevcut testler kolaylaştırılmadı. Sonradan yalnızca `tests/regression_n04.test.js` (yeni) ve `tests/golden_eval.json` (ilk sürüm) eklendi; PR açıklamasında da listelendi.
