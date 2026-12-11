# JulienneTube: Yemek tekniği sor, tam o saniyeyi izle

**YZM301 · Ödev 9 · repli-qa v2: "Decision, not generate"**  
Öğrenci: Tuana Metdar (241478046) · Kod adı: `julienne-tube`

Kullanıcı bir mutfak tekniği sorar ("havuç julienne nasıl kesilir?", "beşamel topaklanıyor"). Sistem **hiçbir şey üretmez**. 23 kliplik damıtılmış katalogdan soruya uyan **tek bir YouTube aralığını** seçer ve o aralığı `start`/`end` ile oynatır. Kararı hangi katmanın verdiği (anahtar kelime, LLM ya da fallback), gecikme ve maliyet ekranda görünür.

- **Canlı demo:** https://repli-qa-v2-psi.vercel.app
- **Demo video (60–90 sn):** https://youtu.be/hiQNnisabZw
- Sözleşme ve eşikler: [`SPEC.md`](SPEC.md) · Ölçümler: [`eval_report.md`](eval_report.md)

## Kurulum (3 komut)

Bağımlılık yok, Node 20+ yeterli.

```bash
cp .env.example .env              # GEMINI_API_KEY / OPENROUTER_API_KEY değerlerini girin (anahtarsız da çalışır: yalnızca anahtar kelime)
npm test && npm run eval          # birim testleri + 33 soruluk altın set → eval_report.md
npm run dev                       # http://localhost:3000
```

**Vercel'e yayınlama:** Projeyi içe aktarırken *Root Directory* olarak `odev/241478046-julienne-tube` seçilir. *Environment Variables* bölümüne `GEMINI_API_KEY`, `OPENROUTER_API_KEY` ve `ROUTER=gemini` girilir. Anahtarlar yalnızca `api/route.js` serverless fonksiyonunda okunur, tarayıcıya hiç gitmez.

## Mimari

```
index.html ──POST /api/route {q, router}──► api/route.js (Vercel)
                                             └─ src/api.js      → cevap = karar + katalog kaydının oynatma alanları
                                                └─ src/router.js → Aşama 1 ön katman → Aşama 2 LLM seçici → fallback
                                                   └─ src/llm/gemini.js · src/llm/openrouter.js (JSON şeması + clip_id enum)
```

| Dosya | Sorumluluk |
|---|---|
| `catalog.json` | 23 klip + `FALLBACK_01`: kaynak, aralık, transkript, etiket, anahtar kelime |
| `src/router.js` | Boş, uzun ve saldırı içeren girdiyi ayıklar, anahtar kelime kararını verir, LLM çağrısını zaman aşımıyla sarar, katalog dışı id'yi engeller |
| `src/llm/*` | Yalnızca `clip_id + title + tags` gönderir. Çıktı `enum` ile katalog id'lerine kısıtlıdır. |
| `src/api.js` | Üretim yasağının son kapısı: cevaba yalnızca katalogdaki kaydın alanları eklenir |
| `eval/run_eval.js` | Tek komutla eval. `--router`, `--remote <canlı-url>` ve `--import` modları var. |
| `scripts/regression-gate.js` | `commit-msg` kancası, ayrıntısı aşağıda |

## Kataloğu nasıl damıttım?

Kaynak havuzu YouTube'daki Türkçe yemek tekniği videolarıydı: COOK'lu Hayat (COOK Akademi), Refika'nın Mutfağı, Temel Mutfak Teknikleri, Yemek Ekranı, Sadık Kılıç, Serkan'ın Mutfağı, Chef Sidar Budak, İdil Yazar, Deniz Mutfakta, Yeme & İçme, Hamur Bizim İşimiz, Meltem Açıkel, Sevilay ile Pratik Bilgiler ve Ali Sadıkoğlu. Her teknik için YouTube'da arama yaptım ve önce popüler (görüntülenmesi yüksek), anlatımlı videolara baktım. Sonra her videonun YouTube'un kendi **zaman damgalı otomatik transkriptini** ("Konuşma metni" paneli) tarayıcıda açıp metin olarak okudum. Sadece müzik içeren ya da transkripti olmayan videoları eledim. Bunlar Onedio, Lokma, Pirge, YAPYAP ve Arda'nın Mutfağı'nın bazı videolarıydı. Ardından transkriptte tekniğin anlatıldığı satırları bulup `start_s` ve `end_s` değerlerini o satırların zaman damgalarından aldım. Böylece her aralık 10–60 sn içinde kaldı. `transcript` alanına o aralıkta söylenen metni otomatik transkriptteki haliyle koydum. Yazım hataları YouTube ASR'ına ait, düzeltmedim. Toplam 18 videodan 23 klip çıktı: uzun videolardan birden fazla aralık aldım, örneğin Refika'nın yumurta videosundan hem "rafadan/kayısı/katı" hem "kabuk soyma" aralığı. 18 videonun hepsinin gömülebilir (`playableInEmbed`) olduğunu ve aralıkların video süresi içinde kaldığını kontrol ettim. **23 klibin aralığını transkriptle tek tek eşleştirdim. Görüntüyle elle izleyerek kontrol ettiklerim:** canlı sitedeki örnek sorulardan 6 klip (JULIENNE_01, RAFADAN_KAYISI_01, BESAMEL_SUT_01, PILAV_DEMLEME_01, SOGAN_DOGRAMA_01, MASAT_01); hepsi doğru yerden başlayıp soruyla ilgili kısmı gösterdi. Alan dışı "bugün hava nasıl?" sorusu beklendiği gibi FALLBACK_01 klibine düştü. Videolar indirilmedi ve yeniden yüklenmedi. Oynatma yalnızca `youtube.com/embed/<id>?start=&end=` ile yapılıyor. Her klibin orijinal linki `source_url` alanında duruyor.

## Regresyon: her commit'ten önce tüm test takımı yeşil

`npm run hooks` komutu `git config core.hooksPath` ile `.githooks/commit-msg` kancasını açar. Kanca her commit'te `scripts/regression-gate.js` dosyasını çalıştırır:

- **Normal commit:** `node --test` ile **tüm** test takımı koşar. Tek bir test kırmızıysa commit reddedilir.
- **TDD kırmızı adımı:** Mesajı `test(red):` ile başlayan commit **yalnızca `tests/` altındaki** dosyaları içerebilir. Yeni testler **gerçekten kırmızı** olmalıdır, zaten geçiyorlarsa "sahte kırmızı" diye reddedilir. **Diğer bütün testler yeşil** kalmalıdır.

`git log` içinde her davranış için önce `test(red): …`, hemen ardından onu yeşile çeviren `feat:`/`fix:` commit'i görülür. Kancanın her commit'te bastığı çıktı: `✔ Regresyon kapısı: N test dosyasının tamamı yeşil.`

## TDD ile yazılan davranışlar (`tests/`)

1. LLM katalog dışı bir `clip_id` döndürürse fallback devreye girer.
2. Boş girdi LLM'e **gitmeden** fallback'e düşer (LLM çağrı sayısı 0).
3. **Üretim yasağı:** Cevapta sözleşme dışı alan yoktur. `clip` içindeki her değer `catalog.json` kaydıyla birebir aynıdır. LLM `answer`/`text` gibi alanlar uydursa bile bunlar cevaba sızmaz (`tests/router.test.js`, `tests/api.test.js`).
4. LLM hatası ya da zaman aşımı sistemi çökertmez.
5. Prompt injection ve 300 karakterden uzun girdi LLM'e gitmez.
6. LLM'e giden istemde transkript yoktur, sadece `clip_id + title + tags` vardır.

## AI Ajan Beyanı

- **Kullanılan ajan:** Claude (Anthropic). SPEC taslağı, TDD testleri ve kod, YouTube'da aday video arama ve transkript okuma, eval koşucusu ve bu README'nin ilk taslağı için kullandım. Demo video da canlı sitede sorulan gerçek sorulardan alınmış ekran görüntüleri birleştirilerek ajanla hazırlandı. Konu seçimi (yemek teknikleri), klip seçimleri ve son kontrol bende.
- **"Testler geçti" dendi ama çalışmıyordu:** İlk `npm test` betiği `node --test tests/` şeklindeydi. Node 22 dizini test dosyası sanıp `MODULE_NOT_FOUND` ile tek bir başarısız "test" raporladı, yani hiçbir test aslında koşmuyordu. `npm test` çıktısını okuyunca fark ettim ve `"tests/*.test.js"` kalıbına çevirdim.
- **Eval'in yakaladığı mantık hatası:** Ön katman skoru eşleşen kelime sayısıyla hesaplanıyordu. Bu yüzden "Fesleğeni ince şeritler halinde…" sorusu, iki kelimelik "ince şerit" yüzünden yanlışlıkla julienne'e gidiyordu. Birim testler yeşildi. `npm run eval` çıktısındaki yanlışlar listesinde (Q03) gördüm, önce kırmızı test yazdım, sonra düzelttim.
- **Katalog:** Ajanın ilk bulduğu bazı popüler videoların transkripti sadece "[Müzik]" çıktı. `n`/`t` çıktısına bakarak eledim. Aralıklar uydurulmadı, hepsi transkript zaman damgalarından geliyor.
- **Güvenlik:** İlk yerel geliştirme sunucusu `/.env` gibi gizli dosyaları da statik olarak sunabiliyordu. `curl localhost:3123/.env.example` ile denedim ve nokta ile başlayan yolları engelledim.
- **Kanca sınırı (dürüst not):** Bir `test(red)` commit'ine (`cbafb0e`) yanlışlıkla zaten yeşil olan `golden.test.js` de girdi. Kapı "en az bir dosya kırmızı" diye kontrol ettiği için bunu engellemedi. Test dosyası değişiklikleri PR açıklamasında listelendi.
