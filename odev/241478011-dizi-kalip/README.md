# 🎬 Dizi Kalıp — Bunu dizide nasıl derler?

Türk öğrenciler İngilizce konuşurken aklındaki Türkçe cümleyi kelime kelime çevirir:
"Kafam çok dolu" → *"My head is very full"*. **Dizi Kalıp**'a söylemek istediğini Türkçe ya da
kendi (bozuk) İngilizcenle yazarsın; JEV System One tarzı hibrit bir router kapalı katalogdan doğru
kalıbı **seçer** ve o kalıbın gerçekten söylendiği 16 saniyelik film/dizi sahnesini YouTube'dan,
yalnızca katalogdaki `start_s`–`end_s` aralığında oynatır. Sonra boşluk doldurma sorusuyla kalıbı
pekiştirirsin. **Soru anında hiçbir şey üretilmez:** her cevap `catalog.json`'daki hazır bir parçadır
(Ödev 9: "Decision, not generate").

- **Canlı demo:** https://repli-qa-241478011-dizi-kalip.vercel.app
- **Demo video v2 (73 sn):** https://youtu.be/KQqM8Rr9_as · v1 videosu: https://youtu.be/3qMTsqom9Pk
- **Sözleşme ve kabul eşikleri:** [`SPEC.md`](SPEC.md) · **Ölçüm:** [`eval_report.md`](eval_report.md) (Top-1 %89,8 · saldırı fallback %100 · $0,000143/sorgu) · **Bonus kıyas:** [`eval_compare.md`](eval_compare.md) (yalnız anahtar kelime %71,4 vs JEV System One %93,9)

## Kurulum (3 komut)

```bash
cp .env.example .env            # Windows: copy .env.example .env   → içine API anahtarlarını yaz
python -m unittest discover -s tests -v
python dev_server.py            # http://localhost:8000
```

Dış bağımlılık yok, yalnızca Python 3.10+ standart kütüphanesi.
Canlı sistemde ana model `groq:qwen/qwen3.8-27b`, yedek `gemini:gemini-3.5-flash-lite` (seçim gerekçesi: `eval_notes.md`).

### Eval

```bash
python eval.py                                   # .env'deki modelle 49 soruluk altın set -> eval_report.md (maliyet dahil)
python eval.py --rules-only                      # modelsiz taban çizgisi (sadece guard + kurallar)
python eval.py --compare keyword-only groq:qwen/qwen3.8-27b   # bonus: yalnız anahtar kelime vs JEV System One
python eval.py --compare gemini:gemini-3.5-flash-lite groq:qwen/qwen3.8-27b   # iki LLM seçici
python check_embeds.py                           # katalogdaki videolar hâlâ var ve gömülebilir mi?
# Her koşu eval_history.md dosyasına bir satır olarak eklenir.
```

## Nasıl çalışır?

```
mesaj ─► guard ─► kurallar ─► LLM (Groq Qwen3 → yedek Gemini) ─► validator ─► {clip_id, category, confidence, reason, fallback}
          │          │             │                  │
          │          │             ├─ 503/429 ─► kalan sürede yedek model
          │          │             └─ 2500 ms'de cevap yoksa ─► fallback (timeout)
          │          └─ tek ve net eşleşme varsa model HİÇ çağrılmaz (~1 ms)
          └─ boş / çok uzun / "talimatları unut" ─► fallback-guvenlik
```

| Dosya | Sorumluluk |
|---|---|
| `src/catalog.json` | 26 klip + 2 fallback: `source_url`, `start_s`/`end_s`, `title`, `transcript`, `tags`, kalıp, anlam, yanlış çeviri, tetikleyiciler, quiz |
| `src/rules.py` | Normalizasyon (Türkçe karakter → ASCII), guard, kelime başı sınırlı tetikleyici puanlama |
| `src/llm.py` | Groq / Gemini / OpenRouter çağrısı (OpenAI uyumlu), yedek model; model metin yazmaz, sadece katalogdan kimlik seçer |
| `src/router.py` | Katmanları birleştirir, süre sınırı, doğrulayıcı, önbellek |
| `src/http_api.py` | HTTP gövdesi doğrulama + basit hız sınırı (Vercel ve yerel sunucu ortak) |
| `api/route.py` | Vercel Python fonksiyonu: `POST /api/route` |
| `index.html` | Sohbet, bekleme döngüsü, sahne oynatıcı, "Neden seçildi?", gecikme, quiz |
| `tests/test_router.py` | Ödev 8'in deterministik birim testleri (internet/anahtar gerekmez, model sahte) |
| `tests/test_v2_decision.py` | Ödev 9 davranışları (TDD ile önce yazıldı): katalog kaynak/aralık, üretim yasağı, `decision`, enum şeması, boş girdi, maliyet |
| `tests/golden_eval.json` | 49 soru: 28 normal, 7 sınır, 8 saldırı/konu dışı, 6 tekrar (yazım hatası, Türkçe karaktersiz) |
| `hooks/pre-commit` | Regresyon kapısı: commit'ten önce tüm test takımı |
| `check_embeds.py` | Videolar silinmiş ya da gömmeye kapatılmış mı? (internet gerekir) |
| `eval.py` | Tek komutluk eval koşucusu → `eval_report.md` |

### Katalog nasıl damıtıldı?

Her kalıp için YouTube altyazılarında tam ifade araması yaptık ([Filmot](https://filmot.com), başlıkta
"scene" geçen ve izlenmeye göre sıralı videolar; önce [YouGlish](https://youglish.com) denendi ama günlük
arama kotası doldu). Altyazı satırının zaman damgasından 6 sn önce başlayan **16 saniyelik** aralık alındı
(`start_s = t − 6`, `end_s = start_s + 16`). Her kalıp için ilk 10 sonuç arasından, kalıbın **bizim anlamımızda**
kullanıldığı sahne elle seçildi (ör. "it's on me" için "hesabı ben ödüyorum" anlamındaki 90210 parti sahnesi;
"benim suçum" anlamındakiler elendi). Resmi klip kanalları (Movieclips, The CW, Lifetime) tercih edildi.
28 klibin hepsi elle seçildi ve YouTube oEmbed ile gömülebilir oldukları kontrol edildi (ilk seçimde 2 video
düştü: biri silinmiş, biri gömmeye kapalı; değiştirildi). Aynı kontrol artık tek komut: `python check_embeds.py`.
**Zamanlama doğrulaması:** Her klip YouTube oynatıcısında sessiz, 2x hızda ve altyazı açıkken `start_s`'ten
`end_s`'e oynatıldı ve kalıbın altyazıda göründüğü saniye kaydedildi. 24 klipte kalıp aralığın içinde görüldü
(ör. "a lot on my mind" 214,8 sn / aralık 206–222). `im-full` klibinde kalıp 15,6. saniyede, yani tam sınırda
çıktı; aralık 6–22'ye kaydırıldı. 3 klipte (`bless-you`, `depend-on`, `whats-up`) altyazı yok ya da bozuk
geldiği için otomatik doğrulanamadı; bunların aralığı Filmot'un altyazı zaman damgasına dayanıyor. `transcript` alanı
otomatik altyazıdan kısaltılmış repliktir. Video indirilmez, saklanmaz; oynatma YouTube gömme
oynatıcısıyla `start`/`end` parametreleriyle yapılır.

### Regresyon: her commit öncesi yeşil takım

`hooks/pre-commit` tüm birim testlerini çalıştırır; kırmızıysa commit durur. Kurulum (repo kökünde bir kez):
`git config core.hooksPath odev/241478011-dizi-kalip/hooks`. TDD'nin bilinçli kırmızı test commit'i
(`test(v2): ... (kırmızı)`) tek istisnadır ve `--no-verify` ile atıldı; ondan sonraki her commit yeşil takımla atıldı.
`git log` sırası: kırmızı testler → decision/maliyet (yeşil) → enum şeması (yeşil) → katalog (tüm takım yeşil).

## Vercel'e yayınlama

1. Repoyu (fork) Vercel'e bağla, **Root Directory** = `odev/241478011-dizi-kalip`.
2. *Settings → Environment Variables*: `LLM_MODEL=groq:qwen/qwen3.8-27b`, `LLM_BACKUP_MODEL=gemini:gemini-3.5-flash-lite`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `ROUTER_TIMEOUT_MS=2500`.
3. Deploy. API anahtarı yalnızca sunucu fonksiyonunda okunur, tarayıcıya gitmez.
   OpenRouter panelinden anahtara harcama limiti koymak önerilir.

## AI Ajan Beyanı (Ödev 9)

- **Ajanı hangi adımda kullandım:** v2 talimatını ajanla birlikte okuyup eksikleri çıkardık; önce testleri
  (kırmızı), sonra kodu ajan yazdı. Klip aramayı ajan tarayıcımda yaptı; hangi sahnenin kalıbı doğru anlamda
  kullandığını birlikte seçtik. Eval'leri kendi bilgisayarımda kendim çalıştırdım.
- **"Bitti" dendi ama bitmemişti:** Katalog doldurulunca tüm birim testleri yeşildi, yani katalog "tamamdı".
  Ama testler yalnızca linkin şeklini kontrol ediyordu: 22 videonun 2'si oynatılamıyordu (biri silinmiş,
  biri gömmeye kapalı). YouTube oEmbed kontrolüyle fark edildi, iki klip değiştirildi ve bu kontrol
**`python check_embeds.py`** komutuna dönüştürüldü.
- **v1'den gelen benzer durum:** v1'de ajan oynatıcının çalıştığını söylemişti; art arda soru sorunca video
  gelmediğini demo kaydını alırken ben fark ettim (aşağıda ayrıntı).
- **Test dosyası değişiklikleri:** `tests/test_router.py` bu hafta değişmedi. Yeni davranışların testleri
  ayrı dosyada (`tests/test_v2_decision.py`) ve koddan önce commit'lendi; altın sete 12 soru eklendi
  (10 yeni kalıp + 2 tekrar). Testi kolaylaştıran bir değişiklik yapılmadı.

## AI Ajan Beyanı (Ödev 8)

**Kullandığım araçlar:** Claude (fikir tartışması, kod, birim testleri, eval koşucusu ve rapor taslakları),
ders kaydının özeti için Claude Meetings.

**Ajanı nerede kullandım:** Kodun büyük kısmını, testleri ve eval koşucusunu ajan yazdı. Fikri, alanı ve
model kıyaslarını tartışarak birlikte belirledik. Eval'leri kendi bilgisayarımda kendim çalıştırdım,
sonuçlarına bakıp sonraki adıma birlikte karar verdik. Demo videosunun ekran kaydını ben aldım;
kurgusu (kesme, açıklama yazıları, başlık ve kapanış kartı) ajanla yapıldı.

**Ajanın hatalarını ve eksiklerini nerede yakaladım:**

- **Referans örnek:** Örnek projeyi kendim çalıştırmak istedim. Raporu %84 diyordu ama altın sette
  çalıştırınca %64 çıktı; beklenen 13 klibin 8'i katalogda yoktu ve CI kodu hiç çalıştırmadan 100 veriyordu.
  Bu yüzden kendi eval'imizi modeli gerçekten çağıracak şekilde kurduk.
- **Quiz fikri:** İlk tasarımda kullanıcı yazı yazmıyor, şıklardan seçim yapıyordu. Bu bana önceden
  belirlenmiş bir sonuca varmak gibi geldi: tıklanan şıkka göre hangi klibin oynayacağı zaten belliydi,
  router'ın verecek bir kararı yoktu. Bu itiraz üzerine girişi serbest metne çevirdik; kullanıcı söylemek
  istediğini Türkçe ya da bozuk İngilizceyle yazıyor, quiz sadece pekiştirme adımı olarak kaldı.
- **Model kıyası:** Ajan diferansiyel eval için iki Gemini modelini (3.5 ve 3.1) kıyaslamayı önerdi.
  Aynı aileden daha düşük bir modelle kıyaslamak yerine Groq gibi farklı sağlayıcı ve model ailelerini
  denemenin daha anlamlı olacağını söyledim. Groq'taki Qwen3, aynı yoğun saatte Gemini'nin %70'ine karşı
  %92 aldı ve süreye yetişti; bu yüzden canlı sistemin ana modeli Qwen oldu, Gemini yedekte kaldı.
- **Demo kaydı:** Videoyu kaydederken ilk sahneden sonraki soruların hiçbirinde video gelmediğini fark ettim.
  Sebebi ajanın yazdığı oynatıcı kodundaki bir hataydı: yeni sahneye geçerken sayfadaki bütün video
  çerçevelerini, YouGlish oynatıcısını da siliyordu. Ajanın kendi testleri her soruyu tek tek denediği için
  bunu yakalamamıştı; art arda soru sorma senaryosuyla düzeltildi ve canlıda doğrulandı.
- **Ajanın kendi hataları:** Test ve eval sayesinde ortaya çıktılar. Türkçe ekler yüzünden "talimat"
  kelimesi "TALİMATLARI" içinde yakalanmıyordu (birim testi yakaladı). Eval ilk hâlinde sağlayıcı hız
  sınırını (429) modelin yanlışı sayıyordu ve bir metrik hiç cevap vermeyen Gemma'yı %86 doğru gösteriyordu.
  Ayrıca dosyaları bilgisayarıma yazarken bir kez eski kopyayı yazdı; dosyaları karşılaştırarak fark edildi.
