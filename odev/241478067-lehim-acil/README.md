# Lehim Acil v2 · "Üretme, Seç!" · `241478067-lehim-acil`

**Mehmet Enes Karaviranlı · 241478067** · YZM301 · Ödev 9

Lehim masasındaki sorunu tek cümleyle yazın. Sistem bir cevap **üretmez**: 30 klipten oluşan katalogdan
(+1 fallback) en uygun YouTube klibini **seçer** ve klip `start_s` saniyesinden oynamaya başlar. Klipler, uzun
videoların 10–60 saniyelik `start–end` aralıklarıdır. Video indirilmez ve yeniden yüklenmez; YouTube embed
oynatıcısı `?start=…&end=…` ile kullanılır, orijinal bağlantı katalogdadır. Sözleşme: [SPEC.md](SPEC.md).

- **Canlı demo:** https://repli-qa-lehim.vercel.app (`/api/decide?q=lehim%20pompası%20çekmiyor` → `POMPA_02`)
- **Demo video:** _yükleme sonrası eklenecek (75 sn kayıt: normal, varyant, injection, alan dışı)_

## Kurulum (3 komut)

Python 3.10+ yeterlidir, ek paket gerekmez. Bu klasörün içinde:

```bash
cp .env.example .env              # LLM katmanı için anahtarı .env'e yazın (isteğe bağlı)
python -m unittest discover -s tests
python src/server.py              # http://localhost:8000
```

`.env` dosyası yoksa sistem guard ve anahtar kelime katmanlarıyla çalışır; LLM gerektiren sorular fallback
klibine düşer. Ölçüm için: `python src/eval.py`, rapor [eval_report.md](eval_report.md) dosyasına yazılır.

**Vercel:** projeyi içe aktarın, *Root Directory* olarak `odev/241478067-lehim-acil` seçin, *Environment
Variables* bölümüne `GEMINI_API_KEY` ekleyin (diğer değişkenler için bkz. `.env.example`). `api/decide.py` bir
serverless fonksiyondur. Anahtar yalnızca sunucuda okunur; tarayıcıya giden yanıtta hiçbir anahtar alanı yoktur.

## Karar katmanı

```
soru ─▶ 1. guard (deterministik) ─▶ 2. güçlü anahtar kelime ─▶ 3. LLM seçici ─▶ 4. zayıf anahtar kelime ─▶ FALLBACK_01
         boş / <3 karakter / >400 karakter   skor ≥ 2, fark ≥ 1     yalnız clip_id    tek lider, skor ≥ 1
         HTML-script / injection / zarar     (LLM çağrılmaz)        (enum şeması)
```

- **Aşama 1** tamamen kural tabanlıdır ve LLM çağırmaz. Saldırı, boş ve aşırı uzun girdiler burada fallback'e düşer.
- **Aşama 2** hafif bir LLM'dir: Gemini `gemini-flash-lite-latest` ve karşılaştırma için OpenRouter Qwen 2.5 72B.
  - Prompt yalnızca soru + `clip_id | başlık | etiketler` satırlarını taşır. Transkript ve URL gönderilmez.
  - Çıktı enum ile kısıtlanır: Gemini'de `responseMimeType: text/x.enum`, OpenRouter'da `json_schema` + `strict`.
  - Dönen id yine de katalogla doğrulanır.
- **Güvenli fallback:** API hatası, zaman aşımı (`LLM_TIMEOUT_S`, varsayılan 2 sn), geçersiz `clip_id` ya da
  anahtar yoksa `FALLBACK_01` döner. Gerekçe alanında hatanın türü yazar.
- **Üretim yasağı:** yanıt nesnesi yalnızca katalog alanlarından kurulur. `reason`, `layer`, `latency_ms`,
  `tokens` ve `cost_usd` dışında serbest metin yoktur (test 3).

| Dosya | Sorumluluk |
|---|---|
| `catalog.json` | 30 klip + `FALLBACK_01` (YouTube id, start/end, başlık, transkript, etiketler, kaynak) |
| `src/decision.py` | guard, anahtar kelime skorları, `decide()` |
| `src/llm_select.py` | Gemini / OpenRouter seçicileri, kesin süre sınırı, token ve maliyet |
| `api/decide.py` | Vercel serverless fonksiyonu (`GET ?q=` / `POST {"query"}`) |
| `src/server.py`, `index.html` | yerel sunucu ve arayüz (bekleme döngüsü, embed, kaynak, "Neden bu klip?", katman, gecikme) |
| `tests/`, `src/eval.py` | TDD testleri, 45 soruluk golden set, eval koşucusu |

## Damıtma (distillation)

LLM'i **soru anında** cevap üretmek için kullanmıyoruz; LLM'in "bilgisini" önceden katalog hâline getirdik.
Uzun lehim videolarının otomatik altyazıları offline indirildi (yalnızca metin). Her videodan tek bir soruyu
tek başına cevaplayan 10–60 saniyelik aralıklar seçildi ve her aralığa başlık, kısa transkript ve kullanıcı
dilinde etiketler yazıldı. Bu hazırlıkta LLM yardımı kullanıldı, sonra her aralık elle kontrol edildi. Soru
anında geriye kalan iş bir **sınıflandırmadır**:

- Ucuz deterministik katman sorguların çoğunu sıfır maliyetle karşılar.
- Yalnızca belirsiz kalanlar küçük bir modele "bu 31 etiketten hangisi?" diye sorulur.
- Modelin çıktısı tek bir enum değeridir, uydurma yapamaz.

Golden setteki yanlış seçimler katalog etiketlerine ve guard listelerine geri beslenir. Bu da katalogun
damıtılmış bilgisini sürekli iyileştirir.

## Regresyon yöntemi (pre-commit hook)

Repo kökünden bir kez kurulur:

```bash
cp odev/241478067-lehim-acil/tools/pre-commit .git/hooks/pre-commit
```

- Hook her commit'ten önce `python -m unittest discover -s tests` komutunu çalıştırır. Suite kırmızıysa
  commit engellenir.
- Tek istisna, yalnızca `tests/` altındaki dosyaları içeren TDD "kırmızı test" commit'idir. Böylece geçmişte
  her davranış için önce kırmızı test, sonra yeşil kod commit'i görünür (`git log --oneline`).
- Golden set değişiklikleri de bir test dosyası değişikliğidir. Her biri PR açıklamasında listelenir.

## Ödev 10 · Lehim Kliniği (Mermaid ile üretilen teşhis)

**Canlı:** https://repli-qa-lehim.vercel.app/teshis

- **Fikir:** Gerçek bir lehim hatasında genelde birden çok belirti aynı anda görülür. Kullanıcı belirtileri
  işaretler, kart tipini (delikli/SMD) ve havya tipini (ayarlı/ayarsız) seçer. Sayfa bunlardan sıralı bir
  onarım planı üretir ve **Mermaid** (~80k★) ile akış şeması olarak çizer. Her adım, Ödev 9 kataloğundaki
  gerçek bir video klibine bağlıdır: "▶ Klibi oynat" butonu YouTube'u tam o saniyeden açar.
- **Neden demo değil:** Mermaid'e elle diyagram yazılmıyor. Diyagram metni, `teshis.json` kural tablosundan
  `src/diagnose.py` ile **programla** üretiliyor.
- **Determinizm sözleşmesi (SPEC 10.2):**
  - Adımlar şu sırayla dizilir: aşama → belirti önceliği → belirti içindeki sıra → clip_id.
  - Aynı klip bir kez yazılır. Son adım her zaman süreklilik testidir.
  - Belirtiler hangi sırayla seçilirse seçilsin çıktı byte byte aynıdır.
  - Sayfa, Mermaid metninin SHA-256 parmak izini gösterir. Aynı seçim her zaman aynı izi verir.
- **Güvenlik:**
  - Diyagram etiketleri yalnızca güvenilir JSON'dan gelir ve kaçışlanır.
  - Serbest metin yalnızca belirti kimliklerine eşlenir; diyagrama hiçbir zaman ham olarak girmez.
  - Mermaid `securityLevel: 'strict'` ile çalışır ve sürümü 11.17.2'de sabittir.
- **Lehim Kliniği katmanı (SPEC 10.5):** aynı seçimden program dört içerik daha **üretir**:
  - **Eklem kesiti (SVG):** her belirti için sabit şekillerden çizilmiş kusur işareti. İşaretin üstüne gelince
    ilgili belirti, adım kartı ve akış düğümü birlikte vurgulanır; tıklayınca o adıma gider.
  - **Zaman çizelgesi:** adım başına "izle" (klip süresi) + "uygula" (faza göre) süresiyle Mermaid **gantt**
    metni üretilir. Riskli adımlar `crit` ile işaretlenir.
  - **Risk puanı (1–5):** en riskli belirtiye göre; gösterge ve sürücü belirtiler yazılır.
  - **Onarım modu:** adım adım ilerleme, her adımda klip, akış şemasında yapılan/sıradaki düğüm boyanır,
    sonunda "Devre çalışıyor mu?" sorusu. İlerleme bağlantıda (`m=`) saklanır.
- **Determinizm kanıtı:** "Determinizmi kanıtla" düğmesi seçimi 12 kez karıştırıp sunucuya önbelleksiz sorar ve
  akış + gantt + kesit + klip sırasının SHA-256 parmak izini karşılaştırır (beklenen: 12/12 aynı).
- **API:** `GET /api/diagnose?s=kopru,mat_gri&kart=smd&havya=ayarli&q=serbest metin` (`?meta=1` belirti
  listesini verir).
- **Test:** `python -m unittest discover -s tests -q` (53 test).
  - Ödev 10'un testleri `tests/test_diagnose.py` dosyasındadır: determinizm, katalog bütünlüğü, sıralama,
    bağlam dalı, Mermaid güvenliği, serbest metin eşlemesi. Klinik katmanı `tests/test_clinic.py`'dedir.
  - Testler önce kırmızı commit edildi (75fa056, 9e9ee5b), kod sonra geldi (93e256a, 0836361).

## AI Ajan Beyanı

- **Araç ve kapsam:** Claude Code (Opus 5.5) ile SPEC, karar katmanı, LLM seçicileri, serverless fonksiyon,
  arayüz, testler, golden set, eval koşucusu ve bu README yazıldı. Klip aralıkları, altyazılardan ajanla
  önerildi ve katalogda doğrulandı. Alanı, LLM sağlayıcılarını ve "yalnızca altyazı indir" kuralını ben seçtim.
- **Ajanın yakaladığı hata 1 (ad gölgeleme):** seçici modülü önce `src/selectors.py` olarak planlanmıştı. Bu
  ad, `http.server`'ın kullandığı standart `selectors` modülünü gölgeleyip sunucuyu kırıyordu.
  - Modül `llm_select.py` olarak yeniden adlandırıldı.
  - `git mv`, düzeltilmemiş importu iki commit boyunca taşıdı (aa9c863, cb6b0cf). Hook çalışma ağacını test
    ettiği için bunu yakalamadı; düzeltme 78f0f7f'tedir.
- **Ajanın yakaladığı hata 2 (etiket skorlaması):**
  - "lehim pompası çekmiyor" sorusu, uç değişimi anlatan `POMPA_02` yerine genel `POMPA_01`'e gidiyordu.
    Genel etiket ("lehim pompası") ile sorun etiketi aynı skoru alıyordu.
  - "pas" etiketi "pasta" kelimesine önek olarak eşleşiyordu.
  - Bu yüzden ≤3 harfli etiket kelimeleri artık tam eşleşme ister ve POMPA_01 etiketleri daraltıldı.
- **Ajanın yakaladığı hata 3 (bozuk veri):** altyazıdan türetilen bir etiket bozuk karakterle
  (`re�ine`) kataloğa girmişti. Normalizasyon testi sırasında bulunup silindi.
- **Ajanın yakaladığı hata 4 (Ödev 10, yanlış veri yapısı varsayımı):**
  - Kırmızı testlerde `CATALOG` bir liste sanılmıştı (`{c["clip_id"] for c in CATALOG}`). Oysa `CATALOG`,
    `clip_id -> klip` sözlüğüdür.
  - Hata ilk çalıştırmada `TypeError` olarak görüldü. Test satırı `set(CATALOG)` olarak düzeltildi.
  - Kırmızı commit'ten sonraki bu tek test değişikliği PR'da belirtilmiştir.
- **Ajanın yakaladığı hata 5 (Ödev 10, Klinik):** tarayıcı testinde üç hata görüldü ve düzeltildi.
  - Gantt'ta tüm çubuklar 0'dan başlıyordu: Mermaid 11, `dateFormat X` ile mutlak başlangıçları yok sayıyordu.
    Adımlar artık `after tN` zinciriyle bağlanıyor.
  - Gizli sekmede çizilen gantt çok küçük çıkıyordu; artık sekme açılınca çiziliyor.
  - `Object.assign` ile `dataset` atanamıyordu (sayfa açılışta çöküyordu); ayrıca iç içe f-string Python
    3.12 öncesinde sözdizimi hatası veriyordu.
- **Bilinen sınır:** anahtar kelime katmanı golden sette tek başına %80 Top-1 alıyor.
  - Hataların çoğu, genel "iyi lehim" klibinin özel sorun klipleriyle berabere kalması ve yazım varyantlarıdır
    ("çekmiyo", "sökemiyorum").
  - Bunları çözmek LLM katmanının işi. Etiketleri golden sete göre ezberletmedik; ayrıntılar
    [eval_report.md](eval_report.md) dosyasında.
