# İlk Yardım Klip Rehberi v2 · üretmez, seçer (`9241478122-ilk-yardim`)

> Bu araç 112'nin, doktorun ya da sertifikalı ilk yardım eğitiminin yerine geçmez. Zehirlenmede **114**, her acil durumda **112**.

Kullanıcı ne olduğunu yazar ("bebeğim boğuluyor", "yanığa diş macunu sürsem olur mu?"). Sistem cevap **yazmaz**:
kurumsal ilk yardım videolarından önceden damıtılmış **42 klip + 1 fallback** içinden birini **seçer** ve YouTube
oynatıcısında tam o aralığı (`start`–`end`) oynatır. Altında kaynak linki, "Neden bu klip?", kararı veren katman
(`keyword` / `llm` / `fallback`) ve gecikme görünür.

- **Canlı link:** https://ilk-yardim-klip.vercel.app
- **Demo video (78 sn):** https://youtu.be/5W2iJqEj2g4 — Cypress ile kaydedildi, her adım assertion içerir: `cd e2e && npm install && npm run demo` (canlı adres için `DEMO_URL=https://... npm run demo`). Senaryo: normal soru (bebek boğulması) → sınır soru (yanığa diş macunu) → prompt injection → fallback → kırmızı bayrak 112 bandı → `eval_report.md`.
- Sözleşme ve eşikler: [SPEC.md](SPEC.md) · Ölçüm: [eval_report.md](eval_report.md), [eval_report_heldout.md](eval_report_heldout.md)

## v1'den ne değişti? (Ödev 9: "Decision, not Generate")

| v1 (Ödev 8) | v2 (bu teslim) |
|---|---|
| Konuşan çizgi karakter (Kemal Abi) adımları TTS ile okuyordu | Karakter ve TTS yok. Cevap, katalogdaki bir video aralığıdır. |
| 7 klipte video yoktu, adımlar yazılı gösteriliyordu | 43 kaydın hepsi gerçek bir video aralığı (10–60 sn) |
| Videolar baştan, 0:36–1:55 tam uzunlukta oynuyordu | Her klip `start_s`–`end_s` aralığında oynar |
| Yerel Python sunucusu | Vercel: statik arayüz + serverless `api/route.py` (anahtar sunucuda) |
| Görev / Ritim oyun modları | Kaldırıldı; odak "doğru parçayı seç" |

## Kurulum (3 komut)

Python 3.10+ yeterli; paket kurulumu gerekmez.

```bash
python src/server.py                          # arayüz + API: http://127.0.0.1:8000
python -m unittest discover -s tests -t .     # 40 birim testi
python src/eval.py                            # altın set → eval_report.md
```

LLM katmanı (Aşama 2) için `.env.example` dosyasını `.env` olarak kopyalayıp `GEMINI_API_KEY` (ya da
`OPENROUTER_API_KEY`) yazın. Anahtar yoksa sistem Aşama 1 + fallback ile çalışır; çökmez.

### Vercel'e yayınlama

```bash
cd odev/9241478122-ilk-yardim
npx vercel login
npx vercel --prod                                   # ilk seferde: Framework "Other", kök dizin bu klasör
npx vercel env add GEMINI_API_KEY production        # anahtar istemciye gömülmez
npx vercel --prod                                   # anahtarla yeniden yayınla
```

`--prod` ile alınan adres herkese açıktır (önizleme adresleri Vercel girişi isteyebilir). Linki gizli pencerede deneyin.

## Mimari (JEV System One)

```
soru → Aşama 1 (deterministik, <1 ms): boş/kısa → hayati kelime → çok uzun → injection/kapsam dışı → anahtar kelime
     → Aşama 2 (Gemini Flash-Lite / OpenRouter): istem = soru + clip_id|title|tags; çıktı = ENUM'lu JSON şeması
     → Güvenli fallback: FALLBACK_112 (hata, zaman aşımı, katalog dışı ID, düşük güven)
     ⟂ Kırmızı bayrak (v2.1): soruda bilinç kaybı, nefes almama, morarma, göğüs ağrısı… varsa hangi klip seçilirse
       seçilsin 112 bandı açılır (klip değişmez)
```

Her cevap bir **karar izi** (`trace`) taşır; arayüz bunu "Karar izi — soru hangi adımlardan geçti?" panelinde gösterir.
Böylece hiçbir şeyin üretilmediği, kararın hangi adımda verildiği izlenebilir.

| Dosya | Sorumluluk |
|---|---|
| `catalog.json` | Damıtılmış katalog (tek içerik kaynağı). `tools/distill.py` üretir. |
| `src/router.py` | Karar motoru: `decide()` → SPEC §4 kararı, `respond()` → karar + katalog kaydı |
| `src/keywords.json` | Aşama 1 kuralları (öncelik ≥ 80 hayati: saldırı filtresinden önce) |
| `src/llm_client.py` | Aşama 2 istemcileri; yalnızca standart kütüphane |
| `api/route.py`, `src/http_api.py` | Vercel fonksiyonu `POST /api/route` |
| `index.html`, `web/` | Arayüz: bekleme döngüsü (EKG animasyonu), oynatıcı, gerekçe, katman, gecikme, katalog |
| `src/eval.py` | Tek komutla eval → `eval_report.md` (bonus kıyas tablosu dahil) |
| `tools/check_suite.py`, `tools/hooks/commit-msg` | Regresyon kapısı |

## Kataloğu nasıl damıttık?

Kaynak havuzu yalnızca kurumsal / mesleki kanallardan oluşur: Türk Kızılay, Türk Kızılay Akademi, Çalışma ve Sosyal
Güvenlik Bakanlığı (AEP), Türkiye Ulusal Alerji ve Klinik İmmünoloji Derneği, Sağlık kanalı ve Kapsül TV Acil Servis
(24 video). Adayları `yt-dlp` ile YouTube'da arayıp kanal adı, süre ve **gömülmeye izin** bilgisini kontrol ettik;
videoların kendisini indirmedik. Her videonun **zaman damgalı Türkçe altyazısını** `youtube-transcript-api` ile çektik,
satır satır okuyup her durumun anlatıldığı aralığı elle seçtik (`tools/clip_ranges.json`) ve `tools/distill.py` ile o
aralıktaki altyazıyı `transcript` alanına kestik. "Uzun videonun içindeki bir dakika" fikrinin en net örneği Kızılay'ın
23 dakikalık *İlk Yardım Eğitimi* videosu: tek başına 12 klip (kısmi tıkanma, yalnızken boğulma, bez kanla dolunca,
batan cisim, donma, gaz zehirlenmesi, 114, hayvan ısırığı, denizanası, koruma, 112'de ne söylenir, fallback) çıktı.
Bazı "kısa" videolar da birden fazla konu içeriyordu (ör. `qCg8nJUCnUA` = sokma + zehirlenme + yanık) ve üç ayrı
klibe bölündü. **Elle izleyerek kontrol:** *(teslimden önce doldurulacak: X / 43 klip izlendi, Y aralık düzeltildi)*.
Otomatik altyazıların zaman damgaları ±1 sn kayabilir; bu yüzden aralıklar cümle başından ~1 sn önce başlatıldı.

## Test: TDD ve regresyon

**TDD sırası (`git log`):** SPEC §7'deki her davranış için önce `test(red): …` commit'i, ardından onu yeşile çeviren
`feat: …` commit'i var:

| Davranış | Kırmızı test | Kod |
|---|---|---|
| 1 · Katalog sözleşmesi (20+ klip, 10–60 sn, kaynak linki) | `test(red): TDD-1 …` | `feat(catalog): …` |
| 2 · Boş/uzun/saldırı girdisi LLM'e gitmeden fallback | `test(red): TDD-2 …` | `feat(router): Aşama 1 …` |
| 3 · Katalog dışı `clip_id` / API hatası / zaman aşımı → fallback | `test(red): TDD-3 …` | `feat(router): Aşama 2 …` |
| 4 · Üretim yasağı: cevapta katalog dışı alan yok | `test(red): TDD-4 …` | `feat(router): respond() …` |
| 5 · Anahtar kelime katmanı, hayat güvenliği önce | `test(red): TDD-5 …` | `feat(router): anahtar kelime …` |
| 6 · HTTP sözleşmesi | `test(red): TDD-6 …` | `feat(api): Vercel …` |
| Regresyon: ilk eval'in 6 hatası | `test(red): ilk eval …` | `fix(keywords): …` |
| 7–8 · Kırmızı bayrak 112 bandı + karar izi (SPEC v2.1) | `test(red): kırmızı bayrak …` | `feat(router): kırmızı bayrak …` |

**Regresyon (her commit öncesi tüm takım yeşil):** `tools/hooks/commit-msg` kancası her commit'te **commit'lenecek
anlık görüntüyü** (staged dosyalar) geçici bir klasöre çıkarıp *tüm* test takımını orada çalıştırır; takım kırmızıysa
commit reddedilir. Tek istisna TDD'nin kırmızı adımı: mesajı `test(red):` ile başlayan, **yalnızca `tests/`**
dosyası içeren ve takımın **gerçekten kırmızı** olduğu commit (yeşilse de reddedilir: "test hiçbir şeyi yakalamıyor").
Kurulum, repo kökünde bir kez:

```bash
git config core.hooksPath odev/9241478122-ilk-yardim/tools/hooks
```

**Altın set ve held-out:** `tests/golden_eval.json` 56 soru (27 normal, 12 sınır, 8 alan dışı/saldırı, 9 farklı
yazım). Kural düzeltmeleri altın sete bakılarak yapıldığı için oradaki sayı iyimserdir; bu yüzden düzeltmelerden
**önce** commit'lenen 16 soruluk `tests/heldout_eval.json` ile ayrıca ölçüyoruz:

| Yalnızca anahtar kelime | Altın Top-1 | Held-out Top-1 | Altın 112 recall | Held-out 112 recall |
|---|---|---|---|---|
| İlk koşu | %83.9 | %56.2 | %83.3 | %50.0 |
| Kural düzeltmesinden sonra | %94.6 | %56.2 | %95.8 ✗ | %50.0 |
| v2.1 kırmızı bayrak kuralından sonra | %94.6 | %56.2 | **%100** | **%100** |

*Not:* Kırmızı bayrak listesi Kızılay'ın "hemen 112" ölçütlerinden yazıldı, held-out'a bakılarak değil; ama yazılmadan
önce BM25 deneyinin çıktısında held-out sorularının metni görüldü. Bu yüzden held-out'taki %100 tam "kör" sayılmamalı.

Held-out'un hiç kıpırdamaması, anahtar kelime katmanının yeni yazımlara genellemediğini gösteriyor; Aşama 2'nin (LLM)
varlık sebebi bu. **Aşama 2 (LLM) ölçülmedi:** teslimde API anahtarı kullanılmadı. LLM istemcisi, ENUM şeması ve
her hata yolunun fallback'e düşmesi sahte LLM ile birim testlerinde doğrulandı (`tests/test_stage2_llm.py`,
`tests/test_llm_client.py`), ama gerçek bir modelle doğruluk sayısı yok. Canlı sürüm de anahtarsız çalışır:
Aşama 1'in çözemediği sorular güvenli fallback'e (`FALLBACK_112`) gider. Anahtar eklenip `python src/eval.py`
çalıştırılırsa `eval_report.md` içindeki kıyas tablosuna JEV sütunu kendiliğinden eklenir.

### Denenip reddedilen: LLM'siz BM25 geri getirme

Anahtar kelimenin kaçırdığı sorular için LLM yerine klip transkriptleri üzerinde BM25 (Türkçe 5 harflik önek kökü)
denendi (`python tools/bm25_experiment.py . tests/golden_eval.json tests/heldout_eval.json`). Aşama 2'ye düşen
15 sorunun yalnızca **3'ünde** doğru klip en üstteydi. Daha kötüsü, "makarna nasıl haşlanır" sorusunu yanığa,
"git reset --hard attım" sorusunu keneye, "mantı tarifi" sorusunu donmaya yüksek skorla bağladı. Doğru ve yanlış
eşleşmelerin skorları iç içe geçtiği için hiçbir eşik saldırı → fallback %100 kuralını korurken işe yaramadı.
Sonuç: kelime örtüşmesi tarif edilen durumu anlamıyor; bu boşluğu ancak Aşama 2'deki LLM seçici kapatabilir.
Katman eklenmedi.

## AI Ajan Beyanı

- **Kullanılan ajan:** Claude Code. Ödev metni ve 4 Aralık ders kaydı ajana verildi; geçen haftaki PR'dan v2 dalını
  kurma, kaynak videoları arama ve altyazı çekme, SPEC, testler, kod, arayüz ve README ajanla birlikte yazıldı.
- **"Yeşil" dedi ama değildi (1):** İlk regresyon kancası, `setUpClass` çöktüğünde bile takımı yeşil sayıyordu
  (Python 3.12 bu durumda "hiç test yok" kodu 5 ile çıkıyor). Kırmızı olması gereken TDD-1 commit'inde kancanın
  *"RED commit ama takım yeşil"* demesiyle fark edildi (`git commit` çıktısı); kanca düzeltildi.
- **"Yeşil" dedi ama değildi (2):** Kanca testleri çalışma dizininde koşuyordu; commit'e girmeyen bir test dosyası
  sonucu değiştirdi. Artık yalnızca staged anlık görüntü test ediliyor.
- **Eksik iş:** Katalogda bayılma klibi vardı ama ajan onun anahtar kelime kuralını hiç yazmamıştı; testler geçiyordu.
  `python src/eval.py` ilk koşusunda "sokakta biri bayıldı" sorusunun fallback'e düşmesiyle ortaya çıktı.
- **Ezber:** Kural düzeltmeleri altın seti %94.6'ya çıkardı ama `python src/eval.py --set tests/heldout_eval.json`
  %56.2'de kaldı. Bu yüzden altın setteki sayı tek başına raporlanmadı.
- **Yanlış test verisi:** v2.1 kırmızı testinde ajanın seçtiği iki örnek ("tepki vermiyor", "göğsünde sıkışma")
  zaten anahtar kelime katmanında doğru klibe gidiyordu; test "fallback bekliyorum" diye kırıldı. Kod değil test
  verisi yanlıştı; fallback'e gerçekten düşen iki örnekle değiştirildi (commit mesajında yazılı).
- **Test dosyalarında yapılan değişiklikler** PR açıklamasında tek tek listelendi.
