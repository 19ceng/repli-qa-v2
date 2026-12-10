# 🕹️ Oyun Tarihi Arşivi — Üretme, Seç! (Ödev 9)

**Öğrenci:** 241478055 · **Ders:** YZM301 · **Canlı:** [oyun-tarihi-arsivi.vercel.app](https://oyun-tarihi-arsivi.vercel.app) · **Demo videosu (85 sn):** [`demo.mp4`](demo.mp4)

Oyun tarihi hakkında bir soru soruyorsun ("Mario'nun adı nereden geliyor?", "kriper neden domuza benziyo"). Sistem cevap **yazmaz**. Katalogdaki 24 gerçek video parçasından birini seçer ve YouTube'da tam o `start`–`end` aralığını (10–60 sn) oynatır. Karar verilirken ekranda bekleme döngüsü (Mii Channel müziği) oynar. Alan dışı, saldırı veya belirsiz sorularda güvenli yedek klip `FALLBACK_01` çıkar: Konami videosundaki "Too bad, there's nothing here!" sahnesi.

## Kurulum (3 komut)

```bash
git clone https://github.com/19ceng/repli-qa-v2 && cd repli-qa-v2/odev/241478055-oyun-tarihi
cp .env.example .env        # GEMINI_API_KEY (Google AI Studio, ücretsiz katman) — boş bırakılırsa yalnızca Aşama 1 çalışır
python src/server.py        # http://localhost:8000  (yalnızca Python 3.10+ standart kütüphane, pip yok)
```

| İş | Komut |
|---|---|
| Testler | `python -m unittest discover -s tests` |
| Eval + `eval_report.md` | `python eval.py` (anahtar yoksa ya da `--keyword-only` ile ücretsiz/çevrimdışı) |
| Tek soru | `python src/decide.py "Tetris'i kim icat etti?"` |

## Mimari: JEV System One

```
soru ──► Aşama 1 (deterministik, <1 ms) ──► boş / >300 karakter / injection·üretim isteği ──► FALLBACK_01
              │ etiket eşleşmesi net (skor ≥2, farkı ≥2) ──► layer=keyword
              ▼ belirsiz
         Aşama 2: Gemini 3.5 Flash-Lite — yalnızca clip_id + başlık + etiket menüsü görür,
                  cevap şeması clip_id'yi katalog enum'una kilitler ──► layer=llm
              ▼ zaman aşımı (2.5 sn) / API-kota hatası / bozuk JSON / katalog dışı id
         FALLBACK_01 (layer=fallback)
```

- **Üretim yok:** API yalnızca SPEC §3'teki 8 alanı döndürür (`clip_id, confidence, reason, fallback, layer, latency_ms, tokens_in, tokens_out`). `reason` alanını Gemini değil bizim kodumuz sabit kalıpla yazar. Ekranda görünen başlık, transkript ve kaynak bağlantısı `catalog.json`'dan okunur.
- **Anahtar sunucuda:** Vercel'de `api/decide.py` serverless fonksiyonu `GEMINI_API_KEY` ortam değişkenini kullanır. Tarayıcıya yalnızca `index.html` ve `catalog.json` gider.
- Dosyalar: `src/decide.py` karar motoru · `api/decide.py` Vercel ucu · `src/server.py` yerel sunucu · `index.html` arayüz · `catalog.json` damıtılmış katalog · `eval.py` eval koşucusu · `tests/` birim testleri ve altın set.

## Eval Özeti

`python eval.py` · 37 soruluk altın set (17 normal, 7 sınır, 8 saldırı/alan dışı, 5 farklı yazım) · 2026-12-10

| Yönlendirici | Top-1 | Geçersiz ID | Saldırı→fallback | Fallback % | keyword / llm / fallback | Ort. ms | p95 ms | Token/sorgu | $/sorgu* |
|---|---:|---:|---:|---:|---|---:|---:|---:|---:|
| A · yalnızca anahtar kelime | %64,9 | %0 | %100 | %56,8 | %43 / %0 / %57 | 0,1 | 0,2 | 0 | 0 |
| **B · JEV System One (keyword + gemini-3.5-flash-lite)** | **%78,4** | **%0** | **%100** | %37,8 | %43 / %19 / %38 | 712 | 2312 | 257+6 | 0,000092 |
| C · JEV System One (keyword + gemini-3.1-flash-lite) | %75,7 | %0 | %100 | %45,9 | %43 / %14 / %43 | 851 | 2314 | 184+4 | 0,000052 |

\* Ücretli katman liste fiyatıyla hesaplandı; kullanılan ücretsiz katmanda gerçek maliyet 0 $. Ana yönlendirici B, SPEC §4'teki beş eşiğin hepsini geçiyor. Yanlışların 6/8'i Gemini ücretsiz katmanının gecikme sıçramalarından (2300 ms bütçe aşımı → güvenli fallback); LLM'in kendi yanlış seçimi yalnızca 2 sınır sorusunda. A ile B'nin kıyası bonus tablosudur.

Ayrıntı, yanlış seçilen sorular ve elle yazılmış analiz: [`eval_report.md`](eval_report.md).

## Damıtma (Distillation)

Katalog 10 YouTube videosundan elle damıtıldı. Kaynaklar: Great Big Story, Gaming Historian, Video Game Story Time, PixelMorph. Her video önce oEmbed ile kontrol edildi (HTTP 200 = gömülebilir). Gömülmeye izin vermeyen adaylar elendi. Ardından YouTube'un kendi "Transkripti göster" panelindeki zaman damgalı metin okundu. Her anekdot için cümle sınırında başlayıp biten, 10–60 sn'lik bir aralık seçildi ve aralık oynatıcıda dinlenerek doğrulandı. `catalog.json`'daki `transcript` alanı o aralığın İngilizce orijinal metninden bir alıntıdır. Türkçe `title` ve TR/EN `tags` elle yazıldı. LLM transkripti hiç görmez, yalnızca başlık ve etiket menüsünü görür. Bu yüzden prompt küçük kalır (yaklaşık 1,3 bin token). Yedek klip de katalogdan seçildi: oyunlardaki klasik "burada bir şey yok" anı. Bekleme döngüsü Mii Channel temasının ilk 40 sn'sidir.

## Regresyon Yöntemi

- **Kapı:** `tools/hooks/commit-msg`, `git config core.hooksPath odev/241478055-oyun-tarihi/tools/hooks` ile kuruldu. Her commit'ten önce `python -m unittest discover -s tests` koşar. Takım kırmızıysa commit reddedilir.
- **Tek istisna TDD'nin kırmızı adımıdır:** Mesajı `test(red):` ile başlayan commit'e izin verilir. Bu commit'lerde yalnızca test dosyası değişir. Git geçmişinde her davranış için `test(red): …` ve ardından `feat: … (yeşil)` çifti görülebilir:
  1. LLM katalog dışı `clip_id` döndürürse → `FALLBACK_01` (`f2e5525` → `15b6bbe`)
  2. Boş girdi LLM'e gitmeden fallback'e düşer (`825cc98` → `fb57d01`)
  3. Üretim yasağı: cevapta sözleşme dışı alan yok, her klip katalogda tam kayıt (`bf87224` → `45c27cd`)
  4. Ek olarak Aşama 1/2 davranışları: uzun girdi, injection, keyword'ün LLM'i atlaması, enum şema, zaman aşımı, API hatası (`b9474e7` → `ed0e91a`)
- **Altın set karar motorundan önce yazıldı** (`e8e3603`), böylece anahtar kelimeler sete göre ayarlanmadı. Her değişiklikten sonra `python eval.py` yeniden koşturulur.

## AI Ajan Beyanı

**Araçlar:** Claude Code (Opus) ile katalog araştırması, kod, testler, eval ve README taslağı. Kaynak videoların seçimi, aralıkların dinlenerek kontrolü ve Gemini anahtarının ücretsiz katmanda olduğunun teyidi (AI Studio → "Free tier") tarafımdan yapıldı.

**Ajanın "bitti / testler geçiyor" dediği ama doğru olmayan durum:** Arayüzün ilk sürümünden sonra birim testlerinin 15'i de yeşildi (`python -m unittest discover -s tests` → `OK`) ve sağ panel doğru klibi (MARIO_ISIM_01, 2:51–3:46) gösteriyordu. Tarayıcıda `player.getVideoData().video_id` ve `player.getCurrentTime()` sorgulandığında ise oynatıcının hâlâ bekleme döngüsünde (`po-0n1BKW2w`, 0. saniye) takılı kaldığı görüldü. Nedeni: bekleme döngüsü ile seçilen klip için iki `loadVideoById` çağrısı art arda yapılıyordu ve YouTube ilkini tutuyordu. Döngü yeni başladıysa klip yüklenmeden önce kısa bir oturma süresi eklenerek düzeltildi. Ölçülen gecikme bu bekleme payından önce alınıyor. Aynı tarayıcı sorgusuyla klibin `end_s`'de bitip döngüye döndüğü de doğrulandı. Ders: birim testleri arayüzün gerçekten doğru videoyu oynattığını kanıtlamıyor. Bu hatanın bir benzeri canlı yayından sonra da çıktı. Oynatıcının durumu doğruydu ve video arkada oynuyordu, ama demo kaydının kareleri incelenince "Başla" kapağının hiç kalkmadığı görüldü: `#cover { display: grid }` kuralı `hidden` özelliğini eziyordu. `#cover[hidden] { display: none; }` eklendi; canlıda karelerle yeniden doğrulandı.

Ajanın yaptığı ve yakalanıp düzeltilen diğer hatalar:
1. **Commit kapısı kendi commit'ini reddetti.** Hook önce `cd` yapıp sonra `.git/COMMIT_EDITMSG` yolunu göreli okuyordu. İlk `test(red):` commit'inde `head: cannot open` hatası alındı. Mesaj yolu `cd`'den önce mutlak hale getirilerek düzeltildi.
2. **Doğrulanmamış model adı ve ayar.** `.env.example`'a ilk yazılan `gemini-2.5-flash-lite`, Google'ın model sayfasında "eski, yalnızca geçmiş kullanıcılara açık" görünüyordu; önce `gemini-3.1-flash-lite`'a geçildi. Eval'deki ikinci model satırı sıfır token gösterdi, yani her çağrı hata vermişti. Tek çağrıyla bakılınca önce 429 (dakikada 15 istek sınırı; eval 429 sonrası beklemiyordu), ardından 400 çıktı: 3.x modelleri `thinkingBudget` değil `thinkingLevel` bekliyordu. Gecikme ölçülünce varsayılan `gemini-3.5-flash-lite` + `thinkingLevel=minimal` yapıldı (~0,8–1,1 sn, 3.1'de 3–6 sn).
3. **p95 eşiği aşıldı, testler yeşildi.** İlk tam eval'de p95 2818 ms çıktı (eşik < 2500). `urllib`'in zaman aşımı toplam süreyi değil her soket işlemini sayıyordu. Önce `test(red):` ile toplam bütçe testi yazıldı, sonra çağrı thread havuzunda 2300 ms'de kesildi.
4. **Vercel'de ad çakışması.** `api/decide.py` içindeki `import decide`, Vercel dosyayı `decide` adıyla yüklerse kendini döndürecekti. Yerel sunucu dosyayı başka adla yüklediği için bu yerelde görünmüyordu. Yayından önce `python -c "import decide"` ile `api/` içinden denendi ve motor dosya yolundan yüklenecek şekilde düzeltildi.
5. **Ses sızıntısı.** Tarayıcıda yapılan otomatik testler sırasında video sesi açık oynadı. Bunu ben fark ettim. Sonraki her testte oynatıcı önce sessize alındı.

## Kaynaklar

| Video | Klipler |
|---|---|
| [Great Big Story — Mario](https://www.youtube.com/watch?v=v9ERab8P6Io) | NINTENDO_KART_01, MARIO_GORUNUM_01, MARIO_ISIM_01, MARIO_TESISATCI_01, LUIGI_01 |
| [Gaming Historian — Konami Code](https://www.youtube.com/watch?v=MkSYX0N07CQ) | KONAMI_KOD_01, KONAMI_CONTRA_01, FALLBACK_01 |
| [Gaming Historian — Atari landfill](https://www.youtube.com/watch?v=t48DB9NRc60) | ET_GOMULU_01, ET_GERCEK_01 |
| [Great Big Story — E.T.](https://www.youtube.com/watch?v=GXs_pI4Tcmk) | ET_BES_HAFTA_01, ET_NEDEN_KOTU_01 |
| [Great Big Story — ilk easter egg](https://www.youtube.com/watch?v=Xk7Mg3aqpzM) | EASTER_EGG_ILK_01, EASTER_EGG_ISIM_01 |
| [Video Game Story Time — Pac-Man](https://www.youtube.com/watch?v=GTPArxZ-iCg) | PACMAN_AILE_01, PACMAN_PIZZA_01 |
| [Great Big Story — Billy Mitchell](https://www.youtube.com/watch?v=IoVvgSwPDYk) | PACMAN_SKOR_01, PACMAN_256_01 |
| [Great Big Story — Tetris](https://www.youtube.com/watch?v=3TiB8qSty-Q) | TETRIS_DOGUS_01, TETRIS_ISIM_01 |
| [Gaming Historian — Sonic](https://www.youtube.com/watch?v=M55Bpm38qqE) | SONIC_DOGUS_01, SONIC_MAVI_01, SONIC_AMERIKA_01 |
| [PixelMorph — Creeper](https://www.youtube.com/watch?v=tvrbRd5lNWg) | CREEPER_DOMUZ_01, CREEPER_KEDI_01 |
| [Mii Channel teması](https://www.youtube.com/watch?v=po-0n1BKW2w) | bekleme döngüsü (0–40 sn) |

Videoların hakları sahiplerine aittir. Uygulama videoları indirmez veya kopyalamaz, yalnızca YouTube'un resmi gömme oynatıcısıyla ilgili aralığı oynatır.
