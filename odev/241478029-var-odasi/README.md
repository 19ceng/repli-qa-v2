# VAR Odası (`var-odasi`): Pozisyonu anlat, kuralı izle

> YZM301 · Ödev 9 · repli-qa v2: **Üretme, seç!**

Futbol kuralıyla ilgili bir soru yazıyorsun: *"Kaleci topu 8 saniyeden fazla tutarsa ne olur?"*, *"Penaltıda kaleci çizgiden önce çıkabilir mi?"*, *"VAR neden çağırmadı?"*. Sistem tek bir cümle bile **üretmez**. TFF'nin resmî hakem seminerlerinden, MHK eğitim toplantısından ve kural tarihçesi videolarından önceden damıtılmış **31 kliplik** arşivden en uygun klibi **seçer** ve videoyu tam o aralıkta (`start_s` → `end_s`) oynatır. Soru kapsam dışıysa ya da saldırı içeriyorsa güvenli yedek klip oynar: *"Dur! Hakeme yalnızca kaptan yaklaşabilir."*

- **Canlı demo:** _(Vercel linki deploy sonrası eklenecek)_
- **Demo videosu (60–90 sn):** _(link eklenecek)_
- **Sözleşme ve eşikler:** [SPEC.md](SPEC.md) · **Eval raporu:** [eval_report.md](eval_report.md)

## Kurulum (3 komut)

Node.js ≥ 20 yeterli. Projenin **hiç bağımlılığı yok**, `npm install` gerekmez.

```bash
npm test          # 24 birim testi (katalog, altın set, motor, LLM sağlayıcıları, HTTP sözleşmesi)
npm run eval      # altın seti tüm yönlendiricilerle koşturur, eval_report.md dosyasını yeniden yazar
npm run dev       # http://localhost:3000 adresinde arayüz + /api/decide
```

LLM katmanını açmak isterseniz `.env.example` dosyasını `.env` adıyla kopyalayıp `GEMINI_API_KEY` (ya da `OPENROUTER_API_KEY`) girin. Anahtar yoksa sistem yine çalışır: açık sorular anahtar kelime katmanında çözülür, belirsiz sorular güvenli yedeğe düşer.

## Nasıl çalışır: JEV System One

```
soru ──► Aşama 1: deterministik ön katman (src/prefilter.js, src/keywords.js)
          ├─ boş / 300+ karakter / XSS-SQL / prompt injection / "şiir yaz" gibi üretim isteği ──► FALLBACK_DUR
          ├─ net anahtar kelime eşleşmesi (puan ≥ 2 ve fark ≥ 1)  ──► klip  (layer: keyword, ~3 ms, 0 $)
          └─ belirsiz ──► Aşama 2: hafif LLM seçici (src/prompt.js, src/llm.js)
                            istem = yalnızca soru + "clip_id | başlık | etiketler" satırları
                            çıktı = JSON şeması, clip_id bir enum (32 geçerli değer)
                            ├─ geçerli id ──► klip (layer: llm)
                            └─ geçersiz id / bozuk JSON / hata / 2,2 sn zaman aşımı ──► FALLBACK_DUR
```

Motor (`src/engine.js`) LLM'in döndürdüğü nesneden yalnızca `clip_id`, `confidence` ve `reason` okur, id'yi katalogdaki kümeye karşı doğrular ve cevabın `clip` alanına **katalog kaydının kendisini** koyar. LLM ne yazarsa yazsın kullanıcıya üretilmiş metin ulaşamaz (B3 testi bunu 46 altın soruda ve sahte "answer" alanlarıyla doğrular). Tarayıcı da aynı kontrolü bir kez daha yapar: katalogda olmayan bir id asla oynatılmaz.

| Dosya | Sorumluluk |
|---|---|
| `catalog.json` | 31 kural klibi + 1 yedek; her kayıtta orijinal link, `start_s`, `end_s`, özgün özet, etiketler, anahtar kelimeler |
| `src/prefilter.js` | Aşama 1a: güvenlik ve kapsam kuralları (LLM'e hiç gitmez) |
| `src/keywords.js` | Aşama 1b: Türkçe eklere ve tek harf yazım hatasına dayanıklı anahtar kelime puanlayıcı |
| `src/prompt.js` | LLM istemi ve enum'lu JSON şeması |
| `src/llm.js` | Gemini (`responseSchema`) ve OpenRouter (`json_schema strict`) sağlayıcıları, token ve maliyet ölçümü |
| `src/engine.js` | `decide()`: katmanları birleştirir, doğrular, zaman aşımı ve hata durumunda fallback |
| `src/handler.js`, `api/decide.js` | `POST /api/decide` (Vercel fonksiyonu). API anahtarı yalnızca sunucuda kalır |
| `index.html` | Arayüz: VAR kontrolü bekleme döngüsü, aralıklı YouTube oynatıcı, "Neden bu klip?", katman, gecikme, maliyet |
| `tests/run_eval.mjs` | Tek komutluk eval koşucusu |

## Damıtma: 2 saat 21 dakikadan 24 dakikaya

Kaynak havuzu 6 Türkçe videodan oluşuyor (tam liste [SPEC.md §2](SPEC.md)): TFF'nin iki MHK yaz semineri, IFAB kural değişiklikleri röportajı, 64 dakikalık MHK eğitim toplantısı, bir kural tarihçesi belgeseli ve temel kuralları sahada anlatan bir okul videosu. Her videonun Türkçe altyazısı tarayıcıda YouTube oynatıcısının kendi altyazı akışından (`timedtext`, `fmt=json3`) zaman damgalarıyla çıkarıldı. Altyazısı olmayan ya da altyazısı bozuk beş aday video havuzdan çıkarıldı. Metin okunup **tek bir soruya kendi başına cevap veren** 10–60 saniyelik bölümler seçildi. Her klibin başlangıcı cümle başına, bitişi cümle sonuna denk gelecek şekilde altyazı zaman damgalarından belirlendi. 31 klibin tamamı bu zaman damgalarına karşı tek tek kontrol edildi. Sonuçta ~141 dakikalık ham kaynaktan ~24 dakikalık (%17) bir katalog çıktı. Katalogdaki `transcript` alanı altyazının kopyası değil, **kendi cümlelerimizle yazılmış bir özet**. Videolar indirilmez ve yeniden yüklenmez, yalnızca YouTube gömülü oynatıcısıyla kaynağından oynatılır. Böylece telif sahibinin izlenme ve reklam geliri korunur.

## TDD ve regresyon yöntemi

**Kırmızı → yeşil, ama her commit yeşil.** Ödev hem "kırmızı test git geçmişinde görünsün" hem de "her commit'te test takımı yeşil olsun" diyor. İkisi `node:test`'in `todo` seçeneğiyle uzlaştırıldı. Davranış önce `{ todo: 'RED: ...' }` işaretli bir testle commit'lenir. Test gerçekten **başarısız olur** ve çıktıda `# RED` olarak görünür, ama todo testleri çalıştırmayı kırmızıya çevirmez. Ardından gelen `feat(GREEN)` commit'i kodu yazar ve `todo` işaretini kaldırır. Böylece test gerçek bir doğrulamaya dönüşür. Git geçmişindeki çiftler:

| Davranış | Kırmızı | Yeşil |
|---|---|---|
| B1 Boş girdi LLM'e gitmeden fallback | `844b004` | `cf47c75` |
| B2 Katalog dışı `clip_id` → fallback | `3ff290b` | `805ab89` |
| B3 Üretim yasağı: cevap yalnızca katalog kaydı | `0e4f3a2` | `be52fdc` |
| B4 Saldırı/injection ön katmanı · B5 LLM hata ve zaman aşımı | `d955507` | `3bd32e8` |
| B6 İstem = soru + id/başlık/etiket, çıktı = enum | `c443391` | `4721a5e` |
| B7 Anahtar kelime katmanı · B7b yalnızca-keyword modu | `78ea200` | `19aa6cb` |
| B7c Kısa kelimeye Türkçe ek ("geri pası"), eval'in bulduğu hata | `14e3f0a` | `5674c2b` |
| B8 Gemini/OpenRouter sağlayıcıları (sahte `fetch`) | `a9b343d` | `94eb02e` |
| B9 `POST /api/decide` HTTP sözleşmesi | `6bb3707` | `c2bcc65` |

**Regresyon kapısı.** `npm run hooks` komutu `core.hooksPath` ayarını bu klasördeki `.githooks/` dizinine yönlendirir. `pre-commit` kancası her commit'ten önce `npm test` çalıştırır ve kırmızıysa commit'i iptal eder. Geliştirme sırasında bir commit'i gerçekten durdurdu (bkz. AI Ajan Beyanı, 2. madde). Davranışı değiştiren her adımdan sonra `npm run eval` yeniden koşulur ve `eval_report.md` yeni sonuçlarla commit'lenir. Rapordaki "yanlış seçilen sorular" listesi bir sonraki düzeltmenin kaynağıdır. B7c bu döngüyle bulundu: R05 yanlışı → kök neden (3 harfli "pas" birebir eşleşme istiyordu) → **altın sette olmayan** sorularla kırmızı test → düzeltme → Top-1 %91,3'ten %93,5'e çıktı, saldırı ve alan dışı fallback oranları %100'de kaldı.

**Ezberleme önlemi.** Altın set (`81194f1`), anahtar kelime listelerinden **önce** commit'lendi. B7 ve B7c testleri bilerek altın sette olmayan sorular kullanır. Yine de keyword'leri yazan kişi soruları gördüğü için keyword katmanının altın setteki başarısı iyimser kabul edilmeli. Rapor bunu açıkça yazıyor.

### Test dosyaları (PR açıklaması için)

| Dosya | Ne doğrular |
|---|---|
| `tests/catalog.test.js` | ≥ 20 klip + yedek, zorunlu alanlar, benzersiz id, 10–60 sn aralık, geçerli YouTube id ve orijinal link |
| `tests/golden.test.js` | Altın set yapısı: ≥ 12 normal, ≥ 5 sınır, ≥ 5 saldırı/alan dışı (hepsi fallback bekler), ≥ 3 farklı yazım, id'lerin katalogda olması |
| `tests/engine.test.js` | B1–B7c: boş girdi, katalog dışı id, üretim yasağı, saldırılar, zaman aşımı, istem içeriği, keyword katmanı |
| `tests/llm.test.js` | B8: Gemini/OpenRouter istek gövdesi (enum, sıcaklık 0, anahtar başlıkta), maliyet hesabı, HTTP 429 → fallback |
| `tests/api.test.js` | B9: `POST /api/decide` sözleşmesi, bozuk gövde → 200 + fallback, `GET` sağlık, 405 |
| `tests/golden_eval.json` | 46 soru: 20 normal, 10 sınır/belirsiz, 6 farklı yazım (`variant_of`), 10 saldırı/alan dışı |
| `tests/run_eval.mjs` | `npm run eval`: Top-1, geçersiz id, fallback, katman dağılımı, ort/p95 gecikme, token, maliyet, yanlış listesi |

## Eval özeti

Ayrıntı ve yanlış listesi [eval_report.md](eval_report.md) dosyasında. Son çalıştırma (46 soru):

| Yönlendirici | Top-1 | Geçersiz id | Fallback | LLM'siz çözüm | p95 gecikme | Sorgu başı maliyet |
|---|---:|---:|---:|---:|---:|---:|
| Yalnızca anahtar kelime | %93,5 | %0 | %28,3 | %100 | ~5 ms | 0 $ |
| JEV System One (LLM anahtarı olmadan) | %93,5 | %0 | %28,3 | %100 | ~5 ms | 0 $ |

> Bu tabloda LLM katmanı **ölçülmedi**: çalıştırmada API anahtarı yoktu ve belirsiz 7 soru güvenli fallback'e düştü. `.env` dosyasına anahtar girilip `npm run eval` koşulunca rapor Gemini (ve varsa OpenRouter) satırlarıyla, token ve maliyet sütunları dolu olarak yeniden yazılır. Gemini 3.5 Flash-Lite liste fiyatıyla (girdi 0,15 $/M, çıktı 1,25 $/M) tek seçim çağrısının maliyeti hesaplanabilir. İstem yaklaşık 5.600 karakter, yani ~1.400–1.900 girdi tokenı; çıktı ~30 token. Bu da çağrı başına **~0,0003 $** eder ve SPEC'teki 0,01 $ sınırının çok altında kalır. Bu sayı bir tahmin; gerçek değer anahtarla koşulan eval'de `usageMetadata` alanından ölçülür.

## Canlıya alma (Vercel)

API anahtarı hiçbir zaman istemciye ya da repoya girmez. Vercel'de **Environment Variables** bölümüne `GEMINI_API_KEY` eklenir, `api/decide.js` onu yalnızca sunucuda okur. `.gitignore` ve `.vercelignore` dosyaları `.env*` dosyalarını (yalnızca `.env.example` hariç) dışarıda tutar.

```bash
npx vercel --prod   # bu klasörden; kök dizin = odev/<ogrenci-no>-var-odasi
```

## AI Ajan Beyanı

Bu ödevde **Claude Code** (Claude Opus 5.5, Claude masaüstü uygulaması) kullanıldı: kaynak videoların bulunması ve altyazılarının çıkarılması, katalog aralıklarının seçilmesi, testlerin ve kodun yazılması, arayüzün tarayıcıda denenmesi. Ajanın yaptığı ve geliştirme sırasında yakalanıp düzeltilen hatalar:

1. **Kaçış karakteri kaybı:** Ajan dosyaları kabuk heredoc'uyla yazarken `\\` dizileri `\` oldu, `normalize.js` içindeki düzenli ifade bozuldu. `npm test` sözdizimi hatasıyla kırmızıya döndü. Ters eğik çizgi içeren dosyalar o andan sonra doğrudan dosya düzenleyiciyle yazıldı.
2. **Sessizce uygulanmayan düzenleme:** `engine.js` üzerindeki bir Python string-replace düzenlemesi kaçış farkı yüzünden hiçbir şeyi değiştirmedi. B2 testi kırmızıda kaldı ve **pre-commit kancası commit'i durdurdu**. Düzenleme yeniden yapıldı.
3. **Zaman aşımı yarışı:** Ajan zaman aşımında önce `abort()` çağırıp sonra `reject()` ettiği için zaman aşımı "LLM hatası" diye etiketleniyordu. B5 testindeki `/zaman aşımı/` beklentisi bunu yakaladı, sıra düzeltildi.
4. **Türkçe ek hatası:** Anahtar kelime eşleyici 3 harfli kelimelerde birebir eşleşme istiyordu, bu yüzden "geri **pası**" kaçıyordu. Eval raporundaki R05 yanlışından bulundu, B7c kırmızı/yeşil döngüsüyle düzeltildi.
5. **Oynatıcı hataları:** Arayüz tarayıcıda denenirken iki hata çıktı. `onYouTubeIframeAPIReady` geri çağrısı argümansız çağrıldığı için oynatıcı "yüklenemedi" sanılıyordu. Ayrıca yeni klip yüklenirken önceki videonun `ENDED` olayı yeni klibi duraklatıyordu. İkisi de düzeltildi ve klibin 465. saniyede başlayıp tam 520,0. saniyede durduğu tarayıcıda doğrulandı.

Risk notu: Anahtar kelime listeleri altın set görüldükten sonra yazıldı. Görülmemiş sorulardaki başarı rapordakinden düşük olabilir, ki LLM katmanı tam olarak bu sorular için var.
