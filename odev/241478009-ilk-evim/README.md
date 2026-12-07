# 🏠 İlk Evim: Ev Acil Servisi (`ilk-evim`) · odev9

İlk kez kendi evine çıkan öğrenci için **seçen, üretmeyen** bir soru-cevap motoru. "Kombi basıncı düştü" yazınca uzun bir metin dönmüyor: 21 YouTube videosundan damıtılmış 24 aralıklık katalogdan en uygun videonun **tam o 30–60 saniyesi** açılıyor. Örneğin petek sorusunda 18 dakikalık bir videonun yalnızca 9:49–10:42 aralığı oynuyor. Gaz kokusu, elektrik çarpması, deprem gibi kritik sorular LLM'e hiç gitmiyor ve klibin altında ilgili acil hat (112 / 185 / 186 / 187) tek dokunuşla aranabiliyor.

- **Canlı uygulama:** ✍️ _VERCEL LİNKİ_
- **Demo videosu (60–90 sn):** ✍️ _LİNK_
- **Sözleşme ve eşikler:** [`SPEC.md`](SPEC.md) · **Ölçüm:** [`eval_report.md`](eval_report.md)

## Kurulum (3 komut)

Python 3.10+; hiçbir paket kurulmaz.

```bash
cd odev/241478009-ilk-evim
cp .env.example .env            # OPENROUTER_API_KEY (boşsa yalnızca keyword katmanı çalışır)
python3 src/server.py           # → http://localhost:8000
```

## Test ve Eval

```bash
python3 -m unittest discover -s tests -v    # birim + katalog + üretim yasağı + metamorfik testler (ağsız)
python3 eval/run_eval.py                    # 39 soruluk altın set → eval_report.md (keyword-only + her LLM yan yana)
python3 eval/list_free_models.py            # OpenRouter'da şu an ücretsiz olan modeller (liste sık değişiyor)
```

## Canlı Yayın (Vercel)

1. vercel.com'a GitHub ile giriş yap → **Add New → Project** → fork'u seç.
2. **Root Directory:** `odev/241478009-ilk-evim`. Framework: *Other*. Build ayarlarına dokunma.
3. **Environment Variables:** `OPENROUTER_API_KEY`, `OPENROUTER_MODELS`, `LLM_BUDGET_S=8`.
4. **Deploy.** Arayüz statik (`web/index.html`), yönlendirici `api/route.py` serverless fonksiyonunda çalışır; anahtar tarayıcıya hiç gitmez.

## Kataloğu Nasıl Damıttık?

Her konu için YouTube'da Türkçe arama yapıldı; resmi kurum videoları ve çok izlenen, konuyu doğrudan gösteren usta kanalları öne alındı. Adaylar, Claude'un Claude masaüstü uygulamasındaki tarayıcıyla YouTube'un kendi "transkripti göster" paneli okunarak tarandı. Uzun videolarda transkript anahtar kelimeyle ("hava al", "pürjör", "filtre"...) süzüldü ve konuşmanın o konuya girdiği ve çıktığı saniyeler aday aralık olarak işaretlendi. Gömülmeye izin vermeyen videolar ayıklandı. Ardından her aralık **Habibe tarafından izlenerek** kontrol edildi: ✍️ _X/24 aralık izlendi_. Bu kontrolde rutubet klibinin bitişi 3:53'e, e-Devlet klibinin başlangıcı 0:18'e, kombi donma klibi 0:16–0:40'a çekildi; 60 saniyeyi aşan sigorta (0:58–4:10) ve e-Devlet (0:18–2:08) anlatımları konularına göre 3 ve 2 aralığa bölündü; lavabo için önerilen iki aday beğenilmedi ve Habibe'nin bulduğu video kullanıldı. "Kapıda kaldım" konusu çıkarıldı, çünkü bulunan videoların hepsi anahtarsız kapı açmayı anlatıyordu. Transkriptler YouTube'un otomatik altyazısından alındı ve noktalama ile bariz hatalar elle düzeltildi.

## Regresyon: Kırmızı Takımla Commit Atılmıyor

`.githooks/commit-msg` her commit'te tüm test takımını koşar; takım kırmızıysa commit'i reddeder. Tek istisna, TDD'nin bilinçli kırmızı adımı: mesajı `test(red):` ile başlayan commit'ler. `git log` içinde her `test(red):` commit'inin hemen ardından onu yeşile çeviren `feat:` commit'i gelir. Kancayı bir kez etkinleştirmek için:

```bash
git config core.hooksPath odev/241478009-ilk-evim/.githooks
```

## Mimari

| Dosya | Sorumluluk |
|---|---|
| `src/catalog.json` | Damıtılmış katalog: tek doğruluk kaynağı |
| `src/router.py` | JEV System One: deterministik ön katman → LLM seçici → fallback |
| `src/llm.py` | OpenRouter istemcisi (enum'lu JSON şeması, usage/maliyet) + `MockLLM` |
| `src/app.py` | Yerel sunucu ve Vercel fonksiyonlarının ortak giriş noktası |
| `api/route.py`, `api/catalog.py` | Vercel serverless fonksiyonları |
| `web/index.html` | Bekleme döngüsü → YouTube aralığı, kaynak linki, "Neden bu klip?", katman, gecikme, acil hatlar |
| `klipler/` | Kendi hazırladığımız bekleme döngüsü ve fallback klibi (+ üreticisi) |
| `tests/` | Altın set + birim, katalog, üretim yasağı ve metamorfik testler |
| `eval/run_eval.py` | Tek komutluk eval + diferansiyel tablo |

## AI Ajan Beyanı

✍️ _Bu bölümü kendi cümlelerinle yaz. Aşağıdaki maddeler gerçekte yaşanan olaylardan çıkarılmış bir taslaktır; yaşamadığın ya da hatırlamadığın bir şeyi bırakma._

Kodlama ajanı olarak Claude kullandım. Alan seçimi, klip aralıklarının izlenip onaylanması, OpenRouter/Vercel kurulumu ve gerçek ortamda çalıştırma bende; kodun, testlerin ve klip adaylarının büyük kısmını ajan hazırladı.

1. **"100/100" yanıltıcıydı (odev8).** Ajan yerel puanlama scriptinden 100/100 aldığını söyledi; şüphelenip sorduğumda scriptin kodu hiç çalıştırmadığı, yalnızca dosya varlığına baktığı ortaya çıktı.
2. **"Testler geçti" ama LLM hiç denenmemişti.** Testler sahte (mock) LLM ile geçiyordu. Kendi anahtarımla `py src/router.py "kombinin altindan su damliyor"` çalıştırınca sadece "HTTP 404" gördüm; hata mesajı sebebi gizliyordu. Düzeltilince önerilen ücretsiz modellerin artık ücretli olduğu çıktı.
3. **"Router asla çökmez" tutmadı.** Aynı komutla NVIDIA modelini denerken program `TypeError` ile çöktü: model boş cevap dönünce hata mesajını yazan satır patlıyordu. Düzeltildi, regresyon testleri eklendi.
4. **Klip adaylarının hepsi doğru değildi (odev9).** Ajanın önerdiği lavabo videosunu izleyince beğenmedim ve kendi bulduğum videoyu kullandım; rutubet ve e-Devlet kliplerinin başlangıç/bitiş saniyelerini izleyerek düzelttim.
5. ✍️ _…_

**Test dosyalarında yapılan değişiklikler** (hocanın "ajan testi kolaylaştırarak yeşile ulaşabilir" uyarısı için): `tests/test_router.py` içindeki iki iddia yalnızca yeni katman adlarına uyarlandı (`layer == "guvenlik"` → `(layer, rule) == ("keyword", "guvenlik-kritik")`), iddiaların gücü azaltılmadı. Diğer test değişiklikleri yeni test eklemedir; ayrıntılar commit mesajlarında.
