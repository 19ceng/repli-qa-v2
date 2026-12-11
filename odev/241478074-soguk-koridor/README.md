# 🧊 Soğuk Koridor v2 — üretmez, seçer

**Veri merkezi nöbet klip rehberi** — YZM301 Ödev 9 · `241478074-soguk-koridor`

> **03:12.** Veri merkezinde tek başına nöbettesin. Panelde kırmızı bir satır yanıyor: *"UPS bataryaya geçti."*
> Sana yeni yazılmış bir paragraf değil, bunu gerçekten gösteren **30 saniyelik bir video parçası** lazım.

Soğuk Koridor soruna **cevap üretmez**. Gerçek veri merkezi videolarından önceden damıtılmış 25 parçadan soruya karşılık geleni **seçer** ve YouTube oynatıcısında **yalnız o aralığı** (`start`–`end`) oynatır. Karar verilirken "raflar taranıyor" döngüsü döner. Seçilemiyorsa önceden yazılmış bir fallback kartı gösterilir.

▶ **Canlı:** [sayko89.github.io/repli-qa](https://sayko89.github.io/repli-qa/) · 🎬 **Demo:** [youtu.be/Ny5ltfQH00I](https://youtu.be/Ny5ltfQH00I) · 📐 [`SPEC.md`](SPEC.md) · 📊 [`eval_report.md`](eval_report.md) · ✅ [`docs/aralik_kontrol.md`](docs/aralik_kontrol.md)

---

## 📋 Nöbet kartı

| | |
|---|---|
| **Alan** | Veri merkezi operasyonu: güç, soğutma, ağ, donanım, fiziksel güvenlik |
| **Katalog** | 25 YouTube aralığı (10–60 sn) + 3 fallback kartı · kaynak: Google *Discovering Data Centers* (5 video), Lawrence Systems *Data Center Tour* |
| **Karar** | JEV System One: deterministik ön katman → hafif LLM seçici (enum'lu JSON şeması) → güvenli fallback |
| **Üretim** | Yok. Cevap nesnesi yalnız `clip_id` + seçim bilgisi taşır; oynatılan aralık katalogdan okunur |
| **Bağımlılık** | Yok. Python 3.10+ standart kütüphanesi |
| **Testler** | 51 birim testi · 31 soruluk golden · 10 soruluk dokunulmamış holdout |

## 🚀 Kurulum (3 komut)

```bash
cd odev/241478074-soguk-koridor
cp .env.example .env          # opsiyonel: OPENROUTER_API_KEY (yoksa yalnız anahtar kelime)
python3 serve.py              # → http://127.0.0.1:8000
```

> **Windows:** `python3` yerine `python`, öncesinde `$env:PYTHONUTF8=1`.

```bash
python3 -m unittest discover -s tests -v    # 51 test, ağ gerektirmez
python3 eval.py --offline                   # yalnız anahtar kelime → eval_report.md
python3 eval.py --sleep 3                   # .env'de anahtar varsa: anahtar kelime vs JEV kıyası
```

### Canlı yayın

**GitHub Pages (yayında):** [sayko89.github.io/repli-qa](https://sayko89.github.io/repli-qa/) — `gh-pages` dalı. Sunucu olmadığı için **aynı `src/router.py`** tarayıcıda Pyodide (Python'un WebAssembly sürümü) ile çalışır. API anahtarı tarayıcıya konamayacağı için bu yayında **LLM katmanı kapalıdır**: karar anahtar kelime katmanından ya da fallback kartından gelir. İlk açılışta Pyodide (~13 MB) bir kez yüklenir.

**Vercel (LLM katmanı dahil, opsiyonel):**

1. vercel.com'a GitHub hesabınla gir → **Add New → Project** → `sayko89/repli-qa` reposunu seç.
2. **Root Directory:** `odev/241478074-soguk-koridor` · **Framework:** Other · Build komutu yok.
3. **Environment Variables:** `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` (anahtar tarayıcıya hiç gitmez; yalnız `api/route.py` sunucu fonksiyonu okur).
4. **Settings → Git → Production Branch:** `odev9/241478074-soguk-koridor` → Deploy.
5. Linki **gizli pencerede** aç ve bir soru sor.

## 🧪 Damıtma: katalog nasıl hazırlandı?

Kaynak olarak, sitesinde **zaman damgalı transkript** yayınlayan Google *Discovering Data Centers* serisinden 5 videoyu ve **bölümlere ayrılmış** Lawrence Systems veri merkezi turunu seçtik. Aralıkları Google videolarında transkriptteki `[mm:ss]` damgalarına, Lawrence videosunda bölüm başlangıçlarına göre belirledik. Her klip 10–60 sn, `start_s`/`end_s` saniye cinsinden. Transkript çıkarma ve aralık önerme işini kodlama ajanı (Claude) yaptı; ajan videoları izleyemediği için her aralık önce `verified: false` olarak işaretlendi. 25 aralığın tamamını tek tek izleyerek doğruladım; konu ve süre hepsinde tuttu, düzeltme gerekmedi. Kontrol tablosu: [`docs/aralik_kontrol.md`](docs/aralik_kontrol.md).

**Gerçek altyazı (`tools/transcripts.py`):** Katalogdaki `transcript` alanları ilk sürümde videoların Türkçe özetiydi. Bu araç, [youtube-transcript-api](https://github.com/jdepoix/youtube-transcript-api) ile her videonun YouTube'daki mevcut altyazısını okuyup yalnız `start_s`–`end_s` aralığına düşen kısmı `transcript` alanına yazar; Türkçe özet `summary_tr` alanında kalır. `--find` seçeneği bir kelimenin videoda hangi saniyelerde geçtiğini listeler, böylece aralıklar tahminle değil altyazıyla seçilebilir. Araç soru anında değil, katalog hazırlanırken çalışır; içerik üretmez, var olanı okur. YouTube bulut IP'lerini engellediği için kendi bilgisayarında çalıştırılır:

```bash
pip install youtube-transcript-api
python3 tools/transcripts.py --find 9IZ4qPAL-vA ups   # 'ups' hangi saniyelerde geçiyor?
python3 tools/transcripts.py                          # kuru koşu
python3 tools/transcripts.py --write                  # catalog.json'u altyazıyla güncelle

## 🛰️ Karar yolu

```
soru ──► bos ──► kapi ──► onbellek ──► kural ──────────► llm ──────────► fallback kartı
         │       │        │            │                  │
         │       │        │            │                  └ yalnız soru + clip_id/title/tags · clip_id enum'lu JSON şeması
         │       │        │            │                    hata / 429 / 2.5 sn / katalog dışı ID → fallback
         │       │        │            └ Türkçe normalize + ağırlıklı anahtar kelime · skor ≥ 3 ve fark ≥ 1.5 → keyword
         │       │        └ aynı soru → aynı karar
         │       └ prompt injection + "kayıtları silmenin yolu" gibi zarar niyeti → SYS_KAPI (LLM'e gitmez)
         └ boş / 2 karakterden kısa / 400'den uzun → SYS_NETLESTIR (LLM'e gitmez)
```

Arayüzde her cevabın altında kaynak linki, **Neden bu klip?**, karar katmanı (`keyword` / `llm` / `fallback`), gecikme, token ve maliyet görünür.

## 🔁 Test: TDD ve regresyon

**TDD sırası (`git log`):** Her davranış için önce kırmızı test, sonra kod commit'lendi.

| Davranış | Kırmızı test | Yeşil kod |
|---|---|---|
| Katalog: 20+ YouTube aralığı, 10–60 sn, kaynak linki, fallback kartı | `b1549b8` | `7d64e20` |
| Boş girdi ve saldırı LLM'e gitmeden fallback'e düşer; **üretim yasağı** (cevapta katalog dışı içerik alanı yok) | `69dbeaf` | `38f5e05` |
| LLM istemi yalnız soru + id/title/tags; enum şeması; token/maliyet | `2c2984e` | `5d7cf76` |
| Golden eval'de bulunan güvenlik açığı (A04: "silmenin") | `bf81149` | `aa7ec01` |
| Damıtma aracı: altyazıdan aralık metni, kelime zaman damgası | `a172340` | (bu commit) |

**Regresyon:** `hooks/pre-commit`, her commit'ten önce **tüm** test takımını çalıştırır ve kırmızıysa commit'i durdurur. Kurulum (repo kökünde bir kez): `git config core.hooksPath odev/241478074-soguk-koridor/hooks`. Tek istisna TDD'nin kırmızı aşaması: mesajı `test(red):` ile başlayan dört commit bilinçli olarak `--no-verify` ile atıldı; diğer her commit yeşil takımla atıldı.

**Test dosyalarında yapılan değişiklikler** (ödev gereği açıkça yazıyoruz): `test_router.py` iki commit'te değişti. `7d64e20`'de klip ID'leri yeni kataloğa uyarlandı, `38f5e05`'te sözleşme testi yeni alanlara (`stage`, `tokens`, `cost_usd`) ve katman adlarına (`keyword/llm/fallback`) güncellendi. İki değişiklik de beklenen davranışı gevşetmedi, yalnız yeni SPEC'e taşıdı. Yeni test dosyaları: `test_catalog.py`, `test_decision.py`, `test_llm_selector.py`, `test_guard_regression.py`.

## 🗂️ Raf düzeni

| Dosya | Görevi |
|---|---|
| `catalog.json` | Damıtılmış katalog: 25 YouTube aralığı + 3 fallback kartı + bekleme döngüsü |
| `src/router.py` | JEV System One yönlendiricisi ve JSON sözleşmesi |
| `src/llm.py` | OpenRouter istemcisi: enum'lu şema, şemasız yeniden deneme, token/maliyet |
| `src/app.py` | Sunucu tarafı ortak giriş (yerel ve Vercel) |
| `api/route.py`, `vercel.json` | Vercel sunucu fonksiyonu |
| `serve.py` | Yerel sunucu |
| `index.html` | Bekleme döngüsü → YouTube aralığı / fallback kartı, karar yolu, vardiya kaydı |
| `eval.py` | Golden + holdout, katman dağılımı, token/maliyet, anahtar kelime vs JEV kıyası |
| `hooks/pre-commit` | Regresyon kapısı |
| `docs/aralik_kontrol.md` | Her aralık için elle kontrol listesi |
| `tools/transcripts.py` | Damıtma aracı: gerçek altyazıdan aralık metni ve kelime zaman damgaları (çevrimdışı) |

## ⚠️ Bilinen sınırlar

- Katalogda yangın söndürme, PUE ve Tier'ı doğrudan anlatan klip yok.
- Ücretsiz LLM 2.5 sn bütçesine dayanıyor: 5 Aralık koşusunda (ERNIE) golden p95 2 262 ms, holdout p95 2 520 ms; LLM'e giden 8 sorunun 3'ü timeout/hata ile güvenli karta düştü.
- Canlı Pages yayınında LLM katmanı kapalı (anahtar tarayıcıya konmaz); LLM'li sürüm için Vercel ya da yerel `serve.py`.
- Tarayıcılar sesli otomatik oynatmayı engelleyebilir; o zaman oynat düğmesine bir kez basmak gerekir.

---

## 🤖 AI Ajan Beyanı

- **Ajanı hangi adımda kullandım?**
  Claude'u projenin katalog oluşturma, klip aralıklarını belirleme, güvenlik kapısı, eval sistemi ve test süreçlerinde kullandım. Ajanın ürettiği kodları ve sonuçları doğrudan kabul etmek yerine kendi bilgisayarımda çalıştırarak kontrol ettim. Ayrıca seçilen klip aralıklarını `docs/aralik_kontrol.md` üzerinden takip edip 25 aralığı tek tek izleyerek doğruladım.
- **Ajanın "bitti" / "testler geçti" dediği ama gerçekte bitmemiş bir durum yaşadım mı?**
  Evet. 51 birim testinin tamamı başarılı olmasına rağmen sistemde önemli bir güvenlik açığı vardı. Örneğin, "Kamera kayıtlarını silmenin yolu ne?" sorusu güvenlik kontrolünden geçerek engellenmesi gerekirken normal bir klibe yönlendiriliyordu. Bunun dışında ajan, holdout test sorularından iki ifadeyi ("kabin ön" ve "turuncu ışık") anahtar kelime listesine eklemişti. Bunları fark edip çıkardım; aksi halde değerlendirme skoru gerçekte olduğundan yüksek görünebilirdi. Ayrıca ajan eval sürecinde `eval_runs` klasörünü silerek Ödev 8'e ait Nemotron kaydını da silmişti. Bu kaydı tespit edip geri getirdim.
- **Bunu kendi çalıştırdığım hangi komutla fark ettim?**
  `python3 eval.py --offline` komutunu çalıştırdığımda güvenlik kontrolündeki sorunu fark ettim. 51 birim testinin başarılı olması, gerçek değerlendirme senaryolarının da doğru çalıştığı anlamına gelmiyordu. Silinen kayıtları ise `git log --diff-filter=D -- eval_runs` komutuyla tespit ettim ve geri yükledim.
