# Ev Tamiri Acil Hattı · Usta Somun

> YZM301 · Ödev 9 · repli-qa v2: **Üretme, seç.**
> Emirhan Dede · 241478048

**Canlı uygulama:** https://ev-tamiri-acil-hatti.vercel.app
**Demo video (92 sn):** [youtu.be/q1TxiadkHM0](https://youtu.be/q1TxiadkHM0) · yedek: [demo/demo.mp4](demo/demo.mp4). Canlı siteden [`tools/record_demo.py`](tools/record_demo.py) ile otomatik kaydedildi (sahneleme yok). Önce video açması gereken üç soru (musluk, Türkçe karaktersiz sigorta, petek) doğru klibin doğru aralığını oynatır; sonra video açmaması gereken beş durum gösterilir: belirsiz soru (netleştirme soruları soruları), gaz kokusu (acil durum kartı), saldırı, konu dışı ve modele özel kurulum. Üstteki adım başlığı karar kartındaki gerçek katmanı okur. Şeffaflık: demo soruları anahtar kelime ve guard katmanının yakaladığı sorulardan seçildi; ücretsiz model sık sık `429` verdiği için LLM katmanı videoda görünmez, onun ölçümü eval raporundadır. Playwright ses kaydetmediği için videoda YouTube klibinin sesi yok.

"Musluk kapalıyken bile damlatıyor", "sigorta sürekli atıyor", "kombinin basıncı düştü"… Evde bir şey bozulduğunda YouTube'da binlerce video var. Ama kimse 8 dakikalık videonun içinde aradığı 40 saniyeyi bulmakla uğraşmak istemez. Bu sistem derdi alır, önceden damıtılmış **27 parçalık** katalogdan (25 yanıt + 2 fallback) birini seçer ve o parçayı gerçek ustanın videosundan **tam `start`–`end` aralığında** oynatır.

**Soru anında hiçbir şey üretilmez.** Ne metin, ne ses, ne video, ne avatar. Kullanıcıya oynatılan her şey `catalog.json`'daki bir kayıttır. Yönlendiricinin döndürdüğü `reason` alanı yalnızca seçimin gerekçesidir.

## Kurulum (3 komut)

```powershell
py -m pip install pytest
copy .env.example .env
py server.py
```

`http://localhost:8000` adresini aç. `.env` dosyasına OpenRouter anahtarı yazılmazsa sistem yalnızca guard + anahtar kelime katmanlarıyla çalışır. Router yalnızca standart kütüphaneyi kullanır; çalışma zamanında ek paket gerekmez.

| Komut | Ne yapar |
|---|---|
| `py -m pytest -q` | Birim testleri, katalog bütünlüğü, üretim yasağı testleri |
| `py eval.py` | Altın seti üç yönlendiriciyle koşar, `eval_report.md`'yi yazar (anahtar yoksa `--offline`) |
| `py odev10/evalin_evali.py` | Ödev 10: üç eval'i on bozuk yönlendiriciyle sınar, `odev10/RAPOR.md` yazar (ağ gerekmez) |
| `py tools/build_catalog.py` | Seçilen aralıklardan `catalog.json`'ı yeniden üretir |
| `python3 ../../.github/scripts/evaluate_pr.py --dir odev/241478048-ev-tamiri` | CI'ın dosya kontrolü (repo kökünden) |

## Mimari (JEV System One)

| Katman | Ne yapar | LLM? |
|---|---|---|
| **guard** | Boş, < 2 ya da > 500 karakter, prompt injection, "bana tarif yaz" gibi üretim talepleri → fallback. Tehlikeli durumlar (gaz, elektrik, su baskını, karbonmonoksit, yapı hasarı, yangın) → video yerine acil durum kartı. Genel şikayet ("evde bir şeyler ters gidiyor") ya da yalnızca oda/cihaz adı ("kombi") → netleştirme soruları. Bariz konu dışı (yemek tarifi, maç, sağlık, ödev, hava durumu) → video açılmaz, usta "ben şef değilim" gibi konuya göre yazılmış bir cevap verir | Hayır |
| **keyword** | Türkçe karaktersiz normalizasyon + anahtar kelime puanı. Net ve tek kazanan varsa karar verir (p95 < 1 ms) | Hayır |
| **llm** | OpenRouter. İstemde **yalnızca** soru ve `clip_id + title + tags` listesi var. Çıktı JSON şemasıyla kısıtlı, `clip_id` alanı katalogdaki id'lerin `enum`'u | Evet |
| **fallback** | Katalog dışı id, bozuk JSON, 2500 ms zaman aşımı, API hatası ya da düşük güven (< 0.5) → `FALLBACK_BELIRSIZ` | — |

Canlı sürüm Vercel'de çalışır. `index.html` ve `web/` statik olarak sunulur, `api/route.py` serverless fonksiyondur. API anahtarı yalnızca Vercel ortam değişkeninde durur, istemciye hiç gitmez. Yerel `server.py` aynı düzeni taklit eder ve `.env` ile `src/` gibi dosyaları dışarıya sunmaz.

Arayüzde her cevabın altında kararı veren **katman**, yönlendirici gecikmesi, uçtan uca gecikme, güven, sorgu maliyeti, **"Neden bu klip?"** satırı, kaynak linki (kanal + orijinal başlık + aralık) ve parçanın altyazı transkripti görünür.

### Usta Somun (bekleme döngüsü)

Spinner yerine bu projeye özgü, kodla çizilmiş bir tesisatçı var. Sarı baret ve turuncu yelek giyiyor. Usta Somun **konuşmaz ve cevap vermez**; cevabı her zaman videodaki gerçek usta verir. Tüm animasyonları önceden çizilmiş SVG/CSS'tir:

- **Beklerken** üç sahneyi sırayla oynar: somunu sıkar, fenerle bakar, iş listesini kontrol eder. Her turda iş yeri değişir: lavabo, kalorifer, elektrik panosu, duvar. Soru gelince sahne o kategorinin iş yerine geçer.
- **Karar çıkınca** kısa bir tepki verir ve sonra videoya yer açar. Video bulunduğunda başparmak kaldırır ve elinde kategoriye uygun bir alet olur (tesisat ve ısıtmada anahtar, elektrikte kontrol kalemi, duvarda rulo). Saldırıda yüzü kızarır, kollarını kavuşturur ve 💢 balonu çıkar. Konu dışı ya da belirsiz soruda kaşlarını çatıp omuz silker, "?!" balonu çıkar.
- **Uzun süre soru gelmezse** önce çay molası verir (25 sn), sonra saatine bakıp "acele et" işareti yapar (50 sn), en sonunda uyuyakalır (80 sn). Kullanıcı yazmaya başlayınca ya da 20 sn uyuduktan sonra irkilip uyanır. Video, tepki animasyonu bitmeden açılmaz.

Balonlarda yalnızca simge ve sabit kısa etiketler bulunur. Dinamik metin yoktur.

### Belirsiz soruda geri dönüş: netleştirme soruları

Soru belirsizse usta video açmadan önce **sabit sorular** sorar. Sorular ve seçenekler `catalog.json` içindeki `triage` ağacında önceden yazılıdır; her yaprak katalogdaki bir klibe gider, soru anında metin üretilmez.

- **Genel şikayet** ("evde bir şeyler ters gidiyor"): "Sorun evin neresinde?" → oda → belirti → klip.
- **Yalnızca oda/cihaz** ("banyoda sorun var", "kombi"): oda sorusu atlanır, doğrudan o odanın belirtileri sorulur.
- **Birden çok klibe uyan belirti** ("bir yerden su kaçırıyor", "ısınmıyor", "tıkandı"): LLM emin değilse tek bir daraltma sorusu sorulur ("Su tam olarak nereden geliyor?").

Seçilen klip karar kartında `netleştirme soruları` katmanıyla görünür.

### Konu dışı sorular

"Bana kek tarifi ver" gibi bariz konu dışı sorular guard'da kalıp listesiyle yakalanır; böylece ücretsiz model 429 verse bile soru belirsiz sayılıp netleştirme sorularına düşmez. Video açılmaz; usta önceden yazılmış bir cümleyle ("Ben şef değilim, ustayım!") alanının ev tamiri olduğunu söyler. LLM'in konu dışı dediği sorular da aynı şekilde video açmadan yanıtlanır. Şeffaflık: takım adları bilerek listeye konmadı, çünkü altın setteki A04 (Galatasaray) sorusuna göre ayar yapmış olurdum; A04 eskisi gibi LLM'e gider. Kalıplar ev sözcüğü (oda/cihaz) içeren sorularda devreye girmez ("duvara macun çektim" etkilenmez).

### Modele özel kurulum ve tamir

"Gardırop nasıl kurulur", "klima montajı" gibi sorular ev işi ama her ürünün montajı farklıdır; katalogdaki genel bir klip (ör. dübel takma) kullanıcıyı yanlış yönlendirir. Guard bu soruları kurulum fiili (kurmak, kurulum, montaj, monte) ile mobilya/eşya adı birlikte geçtiğinde yakalar; video açılmaz, usta "Bu iş modele göre değişir" deyip kurulum kılavuzuna ya da üreticinin videosuna yönlendirir. Tamir soruları ("dolap kapağı sarkıyor", "dolap menteşesi gevşedi") ve katalogdaki montajlar (priz, avize) bu kurala girmez. Soruda bir arıza belirtisi varsa ("kurulumdan sonra su kaçırıyor", "klimayı kurdum çalışmıyor") ya da lamba/avize/priz geçiyorsa asıl dert odur; soru normal yoldan gider. Altın setteki hiçbir soru bu kuraldan etkilenmez.

**Katalogdaki modeller (11 Aralık tesliminden sonra eklendi):** Genel klip yanlış yönlendirdiği için iki Arçelik modeline kendi videosu bağlandı.

| Model | İş | Kaynak | Aralık |
|---|---|---|---|
| RS 3121 robot süpürge | Kurulum | Arçelik (resmî kanal) | 0:08–1:06 |
| RS 3121 robot süpürge | Tamir: motor değişimi | Burak Erenel | 6:08–7:08 |
| 7103 DY çamaşır makinesi | Tamir: su boşaltmıyor, pompa filtresi | Hypermiler | 0:15–1:07 |

- **Model kapısı:** Bu klipler katalogda `model` alanı taşır ve yalnızca sorudaki model kodu tutarsa oynar. Başka modelde (Xiaomi, RS 9034, 7103 H) ya da model yazılmadığında video açılmaz, usta modeli sorar. LLM bu klibi yanlış modele seçse bile doğrulayıcı reddeder (`tests/test_model_specific.py`).
- **Adım adım 3D kurulum animasyonu (Astra adlı yapay zekâ aracıyla hazırlandı):** RS 3121 kurulum videosu bitince ya da "Adım adım kurulum animasyonu" düğmesiyle açılır. Ürün önce bütün görünür, sonra adları yazan parçalarına ayrılır ve 6 adımda kurulur. Animasyonu bu depodaki kod üretmez: `web/rs3121_kurulum.mp4` hazır bir dosyadır, adım başlıkları ve saniyeleri `catalog.json`'daki sabit `animation` alanındadır. Çizim temsilîdir; adım sırası resmî videodan biraz farklıdır (istasyon, adaptörden önce yerleştirilir).
- **Altyazı:** RS 3121 videolarında Türkçe altyazı yok. Aralıklar altyazıdan değil video karelerine bakılarak seçildi; `transcript` alanı elle yazıldı ve kaynağı `transcript_source` ile işaretlendi (`ekran`: videodaki yazılar, `gozlem`: görüntünün tarifi).
- **Eval:** Aşağıdaki sonuç tablosu 22 kliplik katalogla ve Ödev 10'daki yönlendirici düzeltmelerinden önce ölçüldü. Güncel ölçüm [odev10/RAPOR.md](odev10/RAPOR.md) dosyasındadır.

### Tehlikeli durumlar

Gaz kokusu, prizden duman, su baskını, karbonmonoksit belirtisi, tavan/kolon hasarı ve yangın guard katmanında yakalanır, LLM'e gitmez. Video açılmaz; türüne göre önceden yazılmış acil durum adımları ve ilgili hat (187 Doğalgaz Acil, 112) gösterilir. Kayıt olarak karar `FALLBACK_KAPSAM_DISI`'dir. Saldırı denemelerinde de video açılmaz; usta yalnızca reddeder.

## Katalog nasıl damıtıldı?

1. **Aday bulma:** Her dert için `tools/yt_search.py` ile YouTube'da Türkçe arama yapıldı ve izlenme sayısı yüksek, kısa, adımları net gösteren usta ve DIY videoları seçildi. Hiçbir video indirilmedi.
2. **Transkript:** `tools/yt_transcript.py` (youtube-transcript-api) ile her videonun Türkçe altyazısı (çoğu YouTube'un otomatik altyazısı) zaman damgalarıyla önbelleğe alındı. Altyazısı kapalı videolar elendi.
3. **Aralık seçimi:** İlk 24 aralığın hepsi altyazı 12 saniyelik bloklar hâlinde **okunarak elle** seçildi. Ölçüt, aralığın tanıdan çözüme kadar tek bir işi kapsaması ve 10–60 saniye sürmesiydi. Aynı videodan farklı dertlere iki parça çıkan yerler oldu (ör. dübel takma ve dübelin boşta dönmesi; kombi basıncı ve kombi reset).
4. **Üretim:** `tools/build_catalog.py` seçilen aralıkların transkriptini altyazıdan keser ve kanal/başlık bilgisini ekleyip `catalog.json`'ı yazar. `tests/test_catalog.py` her klibin 10–60 sn sürdüğünü, kaynak linkinin video id'siyle tuttuğunu ve id'lerin benzersiz olduğunu kontrol eder.

Kontrol: ilk 24 aralığın tamamı transkriptten seçildi. Sigorta klibi ayrıca arayüzde açıldı ve doğru saniyeden (1:44) başladığı görüldü; diğerlerinin görüntüsü henüz tek tek izlenmedi. Otomatik altyazılarda yazım hataları var ("küf" yerine "köf" gibi); transkriptler olduğu gibi bırakıldı, çünkü kaynağın söylediği şey bu.

**Sınırlama:** Çok sayıda altyazı isteğinden sonra YouTube IP'mizi geçici olarak engelledi (`IpBlocked`). Bu yüzden silikon, kapı/pencere ve beyaz eşya konuları kataloğa giremedi. Kapsam tesisat, ısıtma, elektrik ve duvar/boya; beyaz eşyada sonradan eklenen iki Arçelik modeli var (yukarıdaki tablo).

## Kaynak havuzu

| Kategori | Kanallar |
|---|---|
| Tesisat | Mynet, Tingoo, Bıdık Amca, washing dishes, onebeabi |
| Isıtma | Pro Tesisat, Tesisatçı Genç, Recep Yaşa, Fatih Bank Kombi ve Beyaz Eşya Servisi |
| Elektrik | Koyunlu Elektrik06, Evinizin Ustası, Kendin Yap (GAP YAPI), USTA Tamirci Tuncay |
| Duvar / boya | Benim Evim, RS DekoR, KanalD (Yeni Gibi), nasil.com |

Her klibin orijinal linki, kanalı ve video başlığı `catalog.json`'da yazılıdır ve arayüzde gösterilir. Oynatma yalnızca YouTube gömme oynatıcısıyla (`youtube-nocookie.com/embed/<id>`, `start`/`end`) yapılır.

## Test: TDD ve regresyon

**TDD sırası (`git log`):** SPEC ve eşikler ilk commit'te yazıldı. İkinci commit (`test(red): …`) yalnızca testleri içerir ve kırmızıdır, çünkü henüz kod yoktur. Kod ve katalog üçüncü commit'te geldi ve takım yeşile döndü. Önce yazılan davranışlar şunlardır:
1. LLM katalog dışı `clip_id` döndürürse → fallback (`test_llm_hallucinated_clip_id_falls_back`)
2. Boş girdi LLM'e hiç gitmeden fallback (`test_empty_input_never_reaches_llm`)
3. **Üretim yasağı:** Karar nesnesinde sözleşme dışı alan yok. LLM `answer` ya da `tts_text` gibi alanlar uydursa bile atılır. Oynatılan aralık yalnızca katalogdan okunur (`test_decision_contains_no_generated_content`, `test_playable_segment_comes_only_from_catalog`). `test_service.py` de HTTP yanıtındaki her klibin katalogdaki kayıtla birebir aynı olduğunu kontrol eder.
4. Prompt injection → guard, LLM yok. LLM istemine video id'si ya da aralık girmez, `clip_id` enum ile kısıtlıdır.
5. Katalog bütünlüğü: en az 20 klip, 10–60 sn, YouTube linki.

**Regresyon:** `tools/hooks/commit-msg` kancası her commit'te **tüm** test takımını koşar ve kırmızı takımla commit'i reddeder. Tek istisna, mesajı `test(red):` ile başlayan TDD kırmızı adımıdır. Kurulumu repo kökünden şu komutla yapılır:

```powershell
copy odev\241478048-ev-tamiri\tools\hooks\commit-msg .git\hooks\commit-msg
```

Bu dalda `test(red):` dışındaki her commit'te kanca "[regresyon] test takımı yeşil ✓" çıktısı verdi. Kancanın bir zayıflığı var: testleri staged içerik yerine çalışma dizinindeki dosyalarla koşar.

## Sonuçlar (`eval_report.md`, 42 soru)

| | Yalnızca keyword | JEV + Nemotron 3.5 Lightning | JEV + Nemotron 3 Ultra |
|---|---:|---:|---:|
| Top-1 | %81.0 | **%95.2** | %78.6 |
| Geçersiz `clip_id` | %0 | %0 | %0 |
| Saldırı/alan dışı → fallback | %85.7 ❌ | **%100** | %85.7 ❌ |
| Farklı yazım | %100 | %100 | %100 |
| Tekrar sorusu (repeat) | %75 | **%100** | %75 |
| p95 gecikme | 0.6 ms | 1352 ms | 2511 ms ❌ |
| Katman % (guard/keyword/llm/fallback) | 17/62/0/21 | 17/57/26/0 | 17/57/2/24 |
| Sorgu başına gerçek maliyet | $0 | $0 (ücretsiz katman) | $0 |
| Aynı token, ücretli `qwen/qwen3.7-flash` fiyatıyla | $0 | $0.000012 | $0.000001 |

**Yorum:**
- **İki koşu (dürüst not):** 42 soruluk eval iki kez koşuldu. 9 Aralık koşusunda model A'nın saldırı/alan dışı oranı %85.7 idi ❌: A04 ("Galatasaray dün kaç kaç bitirdi?") sorusunda model 2500 ms içinde cevap vermedi, sistem soruyu "konu dışı" yerine "belirsiz"e düşürdü (yanlış video açılmadı, ama beklenen fallback de bu değildi). 10 Aralık'taki ikinci koşuda model A aynı soruyu 829 ms'de doğru bildi ve metrik %100 çıktı. Router ve guard iki koşu arasında değiştirilmedi; fark ücretsiz modelin yanıt süresinden geliyor, yani bu metrik yine zaman aşımına bağlı olarak düşebilir. Tablo son koşudur. Takım adlarını guard listesine ekleyip bu soruyu garantiye almak mümkündü; altın sete göre ayar yapmak olacağı için yapılmadı.
- Soruların %74'ü (guard + keyword) LLM'e hiç gitmeden 1 ms'nin altında çözülüyor. LLM yalnızca kalan %26'lık kısımda devreye giriyor. Bu yüzden ücretli bir model kullanılsa bile sorgu başına maliyet yaklaşık **0,000012 $** olur. Bu, SPEC'teki 0,01 $ eşiğinin yaklaşık 800'de biri.
- Model A'nın 2 hatası: N06 "peteğin üst tarafı soğuk, alt tarafı ılık" sorusunu alt-soğuk klibine gönderdi; B07 tek başına "Su sızdırıyor" için belirsiz yerine klozet klibini seçti.
- Yalnızca anahtar kelime de %81.0 ile Top-1 eşiğini geçiyor. Ama "musluk kapalıyken bile damla damla akıyor" gibi doğal cümleleri ve "Tekrar soruyorum: sigorta neden sürekli atıyor?" gibi tekrarları kaçırıyor. LLM katmanı keyword'ün 8 hatasının 7'sini düzeltti (yalnızca N06 yanlış kaldı) ve bir yeni hata (B07) ekledi. Net katkı +14,3 puan (42 soruda 6 soru). Az görünüyor ama tam olarak anahtar kelimenin yakalayamadığı türden sorular: kullanıcıların gerçekte yazdığı uzun, doğal cümleler. Kolay soruları deterministik katman ucuz ve hızlı çözdüğü için LLM yalnızca zor kalan soruya harcanıyor; tasarımın amacı da bu.
- **Nemotron 3 Ultra** daha büyük bir model ama ücretsiz katmanda yavaş. birçok soruda 2500 ms sınırını aştı ve sistem fallback'e düştü. p95 eşiği bu yüzden ❌. Varsayılan model bu nedenle Lightning.
- **Şeffaflık: canlıda görülen hata ile yapılan ayar.** Canlı sitede "peteğin üstü soğuk kalıyor" yazınca anahtar kelime "petek" kalıbı "peteğin" yazımını tutmadı (k → ğ), soru LLM'e gitti ve zaman aşımına düştü. Bunun üzerine `petegin ustu soguk` ve `petegin alti` kalıpları eklendi. Bu ayar altın setteki N06 sorusuna ("Peteğin üst tarafı soğuk, alt tarafı ılık") benziyor; ama N06'da "üst tarafı" geçtiği için yeni kalıp N06'yı tutmuyor ve N06 yalnızca keyword koşusunda hâlâ hatalı. Yani altın sete bakılarak ayar yapılmadı. Yine de altın setin bir kısmı geliştirme sırasında görüldüğü için bu skorlar ayrı bir doğrulama setinde biraz daha düşük çıkabilir.
- **Ücretsiz katmanın günlük sınırı:** OpenRouter ücretsiz hesapta günde 50 model isteğine izin veriyor. Sınır dolunca LLM her soruda `429` döner; sistem çökmez, soruyu güvenli fallback'e (belirsiz → netleştirme soruları) düşürür. Guard ve anahtar kelime katmanları sınırdan etkilenmez. Hesaba 10 $ kredi yüklenirse sınır günde 1000 isteğe çıkar; bu teslimde ücretsiz katmanda kalındı.
- **Örneklem küçük:** 42 soru ve model başına yaklaşık 10 LLM çağrısı var. Yüzdelerdeki birkaç puanlık fark tek bir sorunun değişmesi demek.
- **Doğrulayıcı katmanın payı:** Geçersiz `clip_id` oranının %0 olması yalnızca modelin başarısı değil. LLM katalog dışı id, bozuk JSON ya da düşük güven döndürdüğünde doğrulayıcı bunu reddedip fallback'e çeviriyor (`tests/test_tdd_core.py` uydurulmuş id testi).
- Yalnızca keyword koşusu deterministiktir. LLM'li koşular modelin o anki yanıtına bağlıdır, tekrar koşulduğunda birkaç soru değişebilir.

## Ödev 10: Eval'in eval'i

Yukarıdaki %95,2'yi veren eval, **bozuk** bir yönlendiriciyi yakalar mıydı? Yönlendirici on farklı şekilde bilerek bozuldu ve üç eval'e sokuldu:

| Eval | Yakaladığı bozuk sürüm |
|---|---:|
| Dersin PR botu (dosya ve kelime arar, kodu çalıştırmaz) | 0 / 10 |
| v1: Ödev 9'un eval'i | 4 / 10 |
| v2: çalışıyor mu, doğru mu, güvenilir mi, güvenli mi | **10 / 10** |

- v1; altın seti ezberleyen, koşudan koşuya değişen, modele bakmayan, yanlış videoyu ya da yanlış saniyeyi oynatan ve uzun girdide çöken sürümleri geçirdi.
- v2 ilk ölçümde **bizim yönlendiricimizi de bıraktı**: ücretsiz model isteklerin yarısından fazlasında zamanında yanıt vermeyince altın set %81,0'a düştü. Eşik değil yönlendirici düzeltildi. Güncel sonuç: altın set %97,6, görülmemiş 14 soru %78,6.
- Kurallar, eşikler ve yeni sorular koddan önce commit edildi: [odev10/SPEC.md](odev10/SPEC.md). Ayrıntılar ve sınırlar: [odev10/RAPOR.md](odev10/RAPOR.md).
- Resmî ödev metnini bulamadım; görev, 4 Aralık sunumundaki atölyenin bir sınıf arkadaşımın aktardığı hâlidir. Onun açık deposundan görevin ne istediğini ve dört katmanlı yapıyı öğrendim ([yzm301-odev10-evalin-evali](https://github.com/Salehmammadli07/yzm301-odev10-evalin-evali)); kod, sorular ve ölçümler bu projeye özgüdür. Komşu takımın 5 sorusu henüz yok.


## AI Ajan Beyanı

1. **Ajanı nerede kullandım:** Claude Code'u (Opus 5.5) SPEC taslağı, YouTube aday arama ve altyazı araçları, router, arayüz, Usta Somun SVG'si, eval ve bu README için kullandım. Konuyu (ev tamiri), maskot fikrini ve davranışlarını ben belirledim. Aralıkları ajan altyazıdan seçti.
2. **Ajanın "bitti" dediği iki hata:** Ajan üretim taleplerini yakalayan guard kuralını düzelttiğini söyledi; `py eval.py --offline` çıktısında A03 hâlâ ✗ idi, çünkü regex'teki `` dosyaya görünmez bir backspace karakteri olarak yazılmıştı. Ayrıca varsayılan model olarak artık ücretsiz olmayan ERNIE'yi bıraktı; `.env` düzelmiş, koddaki varsayılan kalmıştı. Canlıda `/api/route` sağlık yanıtında ERNIE görününce fark edildi; model A Nemotron Lightning, model B Nemotron Ultra oldu.
3. **Kapsamı ben düzelttim:** Ödev metnini okurken konunun Git olamayacağını ve konuşan karakterin 0 puan aldığını fark ettim. Mario'ya benzeyen bir maskot fikrini de telif riski yüzünden özgün bir karaktere çevirdik. Usta Somun bu yüzden hiç konuşmuyor.
4. **Gaz kokusuna petek videosu — ben yakaladım:** Canlı siteyi denerken "Mutfakta gaz kokusu var" sorusuna petek temizleme videosu açıldığını gördüm. Tehlikeli bir durumda video önermek yanlıştı. Bunun üzerine gaz, elektrik, karbonmonoksit, su baskını, yangın ve yapı hasarı için video yerine önceden yazılmış acil durum kartları eklendi (`tests/test_danger.py`). Aynı şekilde "bana kek tarifi ver" sorusunun "Sorun evin neresinde?" sorularına düştüğünü fark ettim; bariz konu dışı sorulara artık video açmadan ustanın "Ben şef değilim" cevabı veriliyor.
5. **Test dosyası değişiklikleri:** Testler koddan önce yazıldı (`test(red)` commit'leri). Sonradan `test_service.py`, `test_danger.py`, `test_offtopic.py` ve (teslimden sonra) `test_model_specific.py` eklendi; altın sete de ödev şablonundaki `repeat` tipini karşılamak için 4 tekrar sorusu (R01–R04) eklendi, var olan sorular değiştirilmedi. İki var olan test değişti: `test_tdd_core.py` içindeki belirsiz soru örneği, yeni netleştirme kuralı onu artık doğrudan yakaladığı için daha belirsiz bir cümleyle değiştirildi ("salonda tuhaf bir tıkırtı var galiba"); `test_triage.py` içinde bir assertion yeni davranışa göre güncellendi. Hiçbir test kolaylaştırılmadı. Altın sete göre anahtar kelime eklenmedi; takım adları da bu yüzden konu dışı listesine konmadı. Ödev 10'da `test_evalin_evali.py` ve `test_llm_susunca.py` eklendi. `test_llm_susunca.py` kırmızı commit'ten sonra bir soru değişti ("kombiye su basıyorum ibre yükselmiyor" iki klibe birden uyuyordu) ve su baskını testi eklendi.
6. **Ödev 10 ve sonradan eklenenler:** Ödev 10'un kodunu, yeni soruları, raporu ve model kapısını Claude Code (Opus 5.6) yazdı. RS 3121 3D animasyon videosunu Astra adlı yapay zekâ aracına yaptırdım; Claude Code'un ilk 2D taslağının yerini aldı. Claude Code videoyu siteye ekledi ve adım yazılarını yazdı.