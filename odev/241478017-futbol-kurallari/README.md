# ⚽ Futbol Kuralları Klip Seçicisi — `repli-qa v2` (`241478017-futbol-kurallari`)

> **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test · **Ödev 9:** *"Üretme, Seç! (Decision, not Generate)"*  
> **Canlı Uygulama (Vercel):** https://repli-qa-v2.vercel.app/  
> **Demo Video (60–90 sn):** https://youtu.be/tXG4dTtTLfw  
> **Sözleşme & Eşikler:** [SPEC.md](SPEC.md) · **Katalog (31 klip):** [catalog.json](catalog.json) · **Ölçüm & Maliyet Raporu:** [eval_report.md](eval_report.md)

Soru sorulduğu anda **hiçbir metin, ses, video veya avatar üretmeyen**; YouTube üzerindeki gerçek futbol kuralı anlatımlarından önceden damıtılmış **30 kural aralığı + 1 genel yedek klip** (`14–58 sn`) içinden soruya tam karşılık gelen parçayı **JEV System One** mimarisiyle seçip resmi YouTube gömme oynatıcısında (`start`–`end`) tam saniyesinde oynatan karar sistemi.

---

## Kurulum ve Çalıştırma (En Fazla 3 Komut)

Harici Python veya Node paketi **yoktur** (yalnızca Python standart kütüphanesi). Linux/macOS ortamında `python` yerine `python3` kullanın.

```bash
git clone https://github.com/19ceng/repli-qa-v2.git && cd repli-qa-v2/odev/241478017-futbol-kurallari
python app.py
# Tarayıcıda aç: http://127.0.0.1:8000/
```

**OpenRouter LLM katmanıyla (JEV System One hibrit mod) çalıştırma:**  
API anahtarı istemciye **asla** gömülmez ve `.env` dosyası commit edilmez (`.env.example` şablonunu inceleyin):

```cmd
:: Windows CMD
set OPENROUTER_API_KEY=ANAHTARINIZ
python app.py
```

```bash
# Linux / macOS / Git Bash
OPENROUTER_API_KEY="ANAHTARINIZ" python3 app.py
```

---

## Kataloğu Nasıl Damıttık? (Distillation Yöntemi)

`catalog.json` içindeki **31 klibin tamamı** (30 içerik klibi + `FALLBACK_HAKEM`) YouTube üzerindeki 7 farklı kanaldan (*Ne Gerek Var*, *Futbol Bilgi*, *Ders Notu Merkezi*, *Son Dakika Spor Haber*, *ENSONHABER*, *90plus1*, *Spor Kütüphanem*) toplam **9 gerçek videodan** çevrimdışı olarak damıtılmıştır. Her video Chrome DevTools üzerinden YouTube'da açılarak resmi **"Transkripti göster (Konuşma metni)"** panelindeki zaman damgalı metinler okunmuş; ilgili kuralın tam başladığı `start_s` ve bittiği `end_s` saniyeleri (`14 sn` ile `58 sn` arasında, Kural 2'deki 10–60 sn sınırına uygun) transkript satırlarından kesilmiştir. Hiçbir video indirilmemiş veya yeniden yüklenmemiştir. Dokuz kaynak videonun tamamında YouTube `oEmbed` (`HTTP 200`) ve `playableInEmbed: true` durumu doğrulanmış, ayrıca `https://www.youtube.com/embed/<id>?start=<s>&end=<e>` oynatıcı kontrolü ve `tests/test_catalog.py` şema/süre testleriyle 31 kaydın tamamı denetlenmiştir.

---

## TDD ve Regresyon Testi Yöntemi (Sommerville 8.2)

1. **Önce Kırmızı Test, Sonra Kod (TDD):** Karar motorunun üç temel davranışı koddan önce kırmızı test commit'i (`test(red): ...`), hemen ardından yalnızca `src/` dosyalarına dokunan yeşil kod commit'i (`feat(green): ...`) olarak geliştirilmiştir (`git log` sırası):
   - **Davranış 1 (Boş girdi LLM'e gitmez):** `302c959` (kırmızı test) → `719179d` (yeşil kod)
   - **Davranış 2 (Katalog dışı `clip_id` / bozuk JSON / timeout → yedek klip):** `1c58ad4` (kırmızı test) → `6622505` (yeşil kod)
   - **Davranış 3 (Üretim yasağı: yalnızca 8 karar alanı döner, içerik sızmaz + Aşama 1 ön katman):** `0cfc389` (kırmızı test) → `abb71d1` (yeşil kod)
   - Hiçbir `feat(green)` commit'inde mevcut test iddiaları zayıflatılmamış veya değiştirilmemiştir.
2. **Staged Anlık Görüntü Pre-Commit Kancası (`tools/hooks/pre-commit`):** Her commit öncesinde tüm test takımının yeşil kalmasını zorlamak için `git config core.hooksPath odev/241478017-futbol-kurallari/tools/hooks` ile aktif edilen bir `pre-commit` kancası yazılmıştır. Kanca çalışma dizinini değil, `git checkout-index` ile geçici klasöre çıkardığı **commit edilecek gerçek staged görüntüyü** `python -m unittest discover -s tests -q` ile koşturur; tek bir test bile kırmızıysa kaynak kod commit'ini reddeder.

```bash
# Tüm birim ve regresyon testlerini koşturma (11 test, ağ gerektirmez)
python -m unittest discover -s tests -v

# 38 soruluk altın seti koşturup eval_report.md üretme (maliyet + katman + hata analizi)
python eval/run_eval.py

# Bonus (+10): Anahtar kelime vs. JEV System One + ikinci LLM modelini yan yana kıyaslama
python eval/run_eval.py --compare-models --model-b google/gemini-3.5-flash-lite
```

---

## Vercel Canlı Yayın Yapılandırması

Bu klasör bağımsız bir Vercel projesi olarak doğrudan yayınlanmaya hazırdır (`vercel.json`, `index.html`, `web/*`, `catalog.json` ve Python serverless fonksiyonları `api/route.py` + `api/health.py`):

1. Vercel'de `repli-qa-v2` fork'unuzu içe aktarın ve **Root Directory** olarak `odev/241478017-futbol-kurallari` seçin.
2. **Environment Variables** bölümüne `OPENROUTER_API_KEY` (ve isteğe bağlı `OPENROUTER_MODEL=qwen/qwen3.8-flash`) ekleyin.
3. Deploy sonrası gizli pencerede linki açıp üst rozette **`JEV System One · qwen/qwen3.8-flash`** yazdığını ve seçilen klibin `start_s` saniyesinden başladığını doğrulayın.

---

## Klasör Yapısı

```text
odev/241478017-futbol-kurallari/
├── SPEC.md                 # Alan, kaynak havuzu, 8 alanlı JSON sözleşmesi, dondurulmuş eşikler
├── catalog.json            # 30 içerik + 1 yedek gerçek YouTube aralığı (14–58 sn)
├── eval_report.md          # Top-1, katman %, gecikme, token/$ maliyeti, kıyas ve hata analizi
├── README.md               # Kurulum, damıtma, TDD/regresyon, Vercel ve AI Ajan Beyanı
├── .env.example            # Sahte değerlerle ortam değişkeni şablonu
├── vercel.json             # Vercel yayın yapılandırması
├── app.py                  # Yerel geliştirme sunucusu
├── api/
│   ├── route.py            # Vercel Python serverless: POST /api/route
│   └── health.py           # Vercel Python serverless: GET /api/health (anahtar sızdırmaz)
├── index.html              # VAR bekleme döngülü YouTube start-end oynatıcı arayüzü
├── web/
│   ├── app.js              # Saha/VAR bekleme animasyonu, embed oynatıcı, şeffaflık paneli
│   └── style.css           # Futbol sahası / VAR monitörü teması
├── src/
│   ├── catalog.py          # catalog.json yükleyici ve 10–60 sn şema denetçisi
│   ├── config.py           # Ortam değişkenleri (anahtar repr'dan gizli)
│   ├── normalize.py        # Türkçe (İ/ı, aksan, kesme) normalizasyonu
│   ├── rules.py            # Aşama 1: güvenlik kapıları + Türkçe gövde/ek etiket skorlayıcı
│   ├── llm.py              # Aşama 2: OpenRouter JSON şeması (clip_id enum) + token/$ hesabı
│   ├── validate.py         # Üretim yasağı (8 alan) doğrulayıcısı
│   └── engine.py           # JEV System One karar motoru + CLI
├── eval/
│   └── run_eval.py         # Tek komutluk altın eval ve yönlendirici kıyas koşucusu
├── tools/hooks/
│   └── pre-commit          # Staged anlık görüntü üzerinde otomatik regresyon kancası
└── tests/
    ├── golden_eval.json    # 38 soruluk altın set (18 normal, 6 sınır, 8 saldırı/alan dışı, 6 argo/tekrar)
    ├── fixtures/mini_catalog.json
    ├── test_engine.py      # TDD birim testleri (üretim yasağı, boş girdi, katalog dışı ID, injection)
    ├── test_catalog.py     # Gerçek katalog (31 klip, 10–60 sn) ve altın set dağılım testleri
    └── test_server.py      # Yerel sunucu ve Vercel serverless uç testleri
```

---

## AI Ajan Beyanı

1. **Ajanı hangi adımlarda kullandım?** Antigravity kodlama ajanını `SPEC.md` şemasının kurgulanmasında, TDD test iskeleti ve JEV System One karar motorunun (`src/`) yazımında, YouTube resmi transkript panelinden zaman damgalarının okunmasında, `api/route.py` Vercel fonksiyonunda ve `eval/run_eval.py` maliyet raporlayıcısında kullandım.
2. **Pre-commit kancasında yakalanan `git diff --cached` hatası:** Ajanın yazdığı ilk `tools/hooks/pre-commit` betiği, geçici test klasörüne `cd` yaptıktan sonra `git diff --cached` çalıştırmaya kalktığı için `git commit` esnasında `error: unknown option 'cached'` hatası üretti; staged dosya kontrolü `cd` öncesine alınarak düzeltildi.
3. **TDD 3. adımda kırılan eski regresyon testi (`test_unknown_clip_id_from_llm_triggers_fallback`):** Ajan Aşama 1 etiket skorlamasını motora bağladığında tüm testlerin geçeceğini varsaydı; ancak `python -m unittest discover -s tests -v` komutu çalıştırıldığında, sahte LLM katalog dışı `HAYALI_KLIP_999` döndürdüğünde motorun yedek klip yerine düşük güvenli `PENALTI_TEST` adayını seçtiği yakalandı (`AssertionError: 'PENALTI_TEST' != 'FB_TEST'`). Test kolaylaştırılmadı; Kural 4 gereği `src/engine.py` düzeltilerek LLM hatalarında doğrudan yedek klibe düşülmesi sağlandı.
4. **Birim testleri `11/11 OK` iken altın eval'in `%55.3` çıkması (`python eval/run_eval.py`):** Tüm birim testler yeşil olmasına rağmen `python eval/run_eval.py` çalıştırıldığında, ilk etiket eşleştiricinin sabit kelime sırası ve dar önek kuralı yüzünden Türkçe ek çekimlerinde (`"kolu ... ofsayt"`, `"kalecinin"`, `"saniyeden"`) `%55.3` doğrulukta kaldığı görüldü. `golden_eval.json` sorularına dokunulmadan `src/rules.py` içinde serbest kelime sırası ve Türkçe gövde/ek eşleşmesi yazılarak yalnızca anahtar kelime doğruluğu `%81.6` (31/38) seviyesine çıkarıldı.
5. **Emekli edilmiş OpenRouter model slug'ları ve düşünme (thinking) bütçesi hatası:** Ajan eğitim verisinden kalma eski `qwen/qwen-2.5-7b-instruct` ve `google/gemini-2.0-flash-001` model adlarını varsayılan yazmıştı; canlı `python eval/run_eval.py --compare-models` koşusunda `cost=$0.000000` ve `http_error (HTTP 404)` dönmesinden yakalandı. OpenRouter `/api/v1/models` listesi sorgulanarak aktif `qwen/qwen3.8-flash` (`reasoning.enabled=false`) ve `google/gemini-3.5-flash-lite` modellerine geçildi.
