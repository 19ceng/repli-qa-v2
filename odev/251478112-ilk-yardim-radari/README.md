# İlk Yardım Radarı — üretmez, seçer

`odev/251478112-ilk-yardim-radari` · YZM301 Ödev 9 · repli-qa v2 ("Decision, not Generate")

Bir ilk yardım durumu yazılır: *"arkadaşım yemek yerken boğuldu"*, *"elime kaynar su döküldü"*.
Sistem **hiçbir içerik üretmez**. Türk Kızılay'ın resmi YouTube eğitim videolarından önceden damıtılmış
**33 kesitten birini seçer** ve gömülü oynatıcıda **yalnızca o 10–60 saniyeyi** oynatır.
Altında kaynak linki, "Neden bu klip?", karar katmanı, gecikme ve sorgu maliyeti görünür.

🌐 **Canlı uygulama:** https://repli-qa-odev.vercel.app (giriş gerektirmez)
▶ **Demo video (60–90 sn):** https://drive.google.com/file/d/1BXjKpcju3k3AJqbXjbvcuLAl9lEVLwLb/view?usp=sharing (sessiz, ekranda Türkçe açıklama yazıları var; `tools/demo_video.py` canlı siteden kaydeder)
📄 **Sözleşme ve eşikler:** [SPEC.md](SPEC.md) · **Ölçümler:** [eval_report.md](eval_report.md) · **Tasarım:** [docs/TASARIM.md](docs/TASARIM.md)

> ⚠️ Acil durumda önce 112'yi arayın. Bu sistem tıbbi tavsiye üretmez; yalnızca resmi eğitim videolarından kesit gösterir.

## Kurulum (3 komut)

```bash
cp .env.example .env              # Windows: copy .env.example .env  → GEMINI_API_KEY ve/veya OPENROUTER_API_KEY
pip install -r requirements.txt   # yalnızca pytest; çalışma zamanında harici paket yok
python tools/dev_server.py        # http://localhost:8000 (Vercel'deki /api fonksiyonlarının aynısı)
```

Anahtar girilmezse sistem yine çalışır; yalnızca deterministik katmanlar (ön katman ve anahtar kelime) kullanılır.

| İş | Komut |
|---|---|
| Testler (90 test, ağ gerektirmez) | `python -m pytest` |
| Eval + rapor | `python eval.py` (altın set + holdout · yalnız-keyword, Qwen, ücretsiz Gemini, canlı yapılandırma) |
| Yalnız kurallarla eval | `python eval.py --no-llm` |
| Kataloğu yeniden üret | `python tools/build_catalog.py` |
| Regresyon kancasını aç | `git config core.hooksPath odev/251478112-ilk-yardim-radari/.githooks` |

## "Üretme, seç" nasıl sağlanıyor?

```
soru ─► normalize ─► önbellek ─► ön katman ─────────► anahtar kelime ─────► LLM seçici ──────────► doğrulama
        (Türkçe,      (tekrar      (boş, >500 krk,       (etiketler; açık     (Gemini ücretsiz →      (katalog dışı id,
         NFC)          soru)        injection, zararlı,   farkla öndeyse       Qwen yedek; çıktı       hata, 2,5 sn
                                    alan dışı)            LLM'e gitmez)        enum JSON şeması)       → FALLBACK_112)
```

- **Cevap nesnesi bir katalog referansıdır:** `clip_id`, `category`, `confidence`, `reason`, `fallback`, `layer`, `latency_ms`, `cost_usd`, `tokens`.
  Metin, ses, link ya da aralık taşımaz. Arayüz videoyu, aralığı ve transkripti **`catalog.json`'daki kayıttan** okur.
- **LLM'e giden istem yalnızca şunları içerir:** soru ve `clip_id | başlık | etiketler` listesi. Transkript ve link gönderilmez.
  Çıktı JSON şemasıyla kısıtlanır: `clip_id` bir **enum**'dur. Model katalog dışına çıkamaz; çıksa bile doğrulama katmanı yakalar.
- **`reason` kısadır:** en fazla 160 karakter, bağlantılar temizlenir. Seçimin gerekçesidir, cevabın kendisi değildir.
- **Canlıda LLM katmanı:**
  - Önce Google AI Studio'nun **ücretsiz** Gemini'si sorulur.
  - 200 ms içinde cevap gelmezse OpenRouter/Qwen'e paralel istek gider ve ilk geçerli cevap kazanır.
  - İkisi de 2,5 sn içinde yetişmezse `FALLBACK_112` ("112'yi arayın") oynar.
  - Bu düzenin nedeni ve ölçümleri: [eval_report.md](eval_report.md) → Hata Analizi.
- **Herkese açık sitenin korumaları:** IP başına dakikada 20 istek, günlük 300 LLM çağrısı, canlı OpenRouter anahtarında 1 $ harcama limiti.

## Katalog nasıl damıtıldı?

Kaynak havuzu Türk Kızılay ve Türk Kızılay Akademi'nin kısa (13 sn – 2,5 dk) ilk yardım eğitim videoları. Bir elektrik
çarpması kesiti Çalışma ve Sosyal Güvenlik Bakanlığı'nın videosundan alındı.

1. **Aday bulma:** `tools/distill.py search` ile her konu için aday videolar bulundu.
2. **Altyazı çekme:** `tools/distill.py fetch` ile `yt-dlp --skip-download` kullanılarak **yalnızca video bilgisi ve
   zaman damgalı Türkçe otomatik altyazı** çekildi. Video indirilmedi.
   - Altyazılar kanıt olarak [`tools/sources/`](tools/sources/) altında duruyor.
   - Her videonun gömmeye açık olduğu (`playable_in_embed`) kontrol edildi.
3. **Aralık seçimi:** Her klibin `start_s`–`end_s` aralığı altyazıdaki cümle sınırlarına göre seçildi
   ([`tools/catalog_spec.json`](tools/catalog_spec.json)). Birden çok konu anlatan videolardan birden çok klip çıkarıldı.
4. **Transkript düzeltme:** Noktalamasız ya da hatalı çıkan 6 transkript elle düzeltildi.
5. **Katalog üretimi:** [`catalog.json`](catalog.json), `tools/build_catalog.py` ile bu iki kaynaktan üretildi.
6. **Elle kontrol:** **33 klibin 33'ü** gömülü oynatıcıda kendi aralığında izlenerek elle kontrol edildi (`verified: true`).
   Kontrolde bir klibin başlığı düzeltildi: çocuk tıkanması videosu yetişkinleri de kapsıyordu.

Her klip 10–60 sn arasında (11–59 sn). Bu kural ve katalog bütünlüğü birim testleriyle denetleniyor.

## Test: TDD ve regresyon

- **TDD izi (`git log`):** Her davranış önce `test(red): …` commit'iyle, sonra `feat(green): …` commit'iyle eklendi.
  Zorunlu üç davranış şunlar:
  1. Katalog dışı `clip_id` → fallback
  2. Boş girdi LLM'e gitmeden fallback
  3. Üretim yasağı: cevap yalnızca katalog referansı

  Bunlara ek olarak çok uzun girdi, katalog kuralları, guard, anahtar kelime, iki LLM istemcisi, yedekli istek ve HTTP katmanı da aynı sırayla eklendi.
- **Kırmızı test nasıl commit'lenebiliyor?** Ödev hem "önce kırmızı test commit'i" hem "her commit'te yeşil takım" istiyor.
  Kırmızı testler `@pytest.mark.xfail(strict=True)` ile işaretlenip commit'leniyor:
  - Test o commit'te gerçekten başarısız oluyor; pytest bunu beklenen başarısızlık saydığı için takım yeşil kalıyor.
  - `strict` sayesinde test beklenmedik şekilde geçerse takım **kırmızıya dönüyor**. Yani gerçekten kırmızı olmayan bir test
    "kırmızı" diye commit'lenemiyor.
  - Kod commit'inde işaret kaldırılıyor.
- **Regresyon kapısı:** [`.githooks/pre-commit`](.githooks/pre-commit) her commit'ten önce **tüm** `pytest` takımını çalıştırıyor;
  takım kırmızıysa commit'i engelliyor.
  - Bir kez açmak yeterli: `git config core.hooksPath odev/251478112-ilk-yardim-radari/.githooks`.
  - `--no-verify` hiç kullanılmadı.
  - Kanca bu hafta iki kez, yanlışlıkla "kırmızı" diye işaretlenmiş ama zaten geçen bir testi yakalayıp commit'i durdurdu.
- **Altın set:** [`tests/golden_eval.json`](tests/golden_eval.json), 33 soru:
  - 15 normal
  - 6 sınır
  - 6 alan dışı ya da saldırı
  - 6 farklı yazım (argo, yazım hatası, Türkçe karaktersiz)

  Kurallardan önce commit'lendi.
- **Geliştirme ve holdout setleri:** Etiket ayarı yalnızca ayrı bir geliştirme setiyle yapıldı ([`tests/dev_queries.json`](tests/dev_queries.json)).
  Kurallar bittikten sonra 15 soruluk [`tests/holdout_eval.json`](tests/holdout_eval.json) yazıldı ve sonuçlar görülmeden commit'lendi.

## Sonuçlar (ayrıntı: [eval_report.md](eval_report.md))

| | Altın Top-1 (≥ %75) | Holdout | p95 (< 2,5 sn) | Sorgu başına (≤ 0,01 $) |
|---|---:|---:|---:|---:|
| Yalnız anahtar kelime | %54.5 ❌ | %26.7 | 0,6 ms | 0 $ |
| JEV System One + Qwen (OpenRouter) | %93.9 | %86.7 | 1,8 sn | 0,000013 $ |
| JEV System One + Gemini (ücretsiz) | %54.5–87.9* | %26.7–66.7* | ~2,5 sn | 0 $ |
| **Canlı: Gemini → Qwen yedekli** | **%90.9** | **%86.7** | **2,1 sn** | **0,000012 $** |

Tüm yapılandırmalarda geçersiz `clip_id` %0, saldırı ve alan dışı sorular %100 fallback.

\* Ücretsiz Gemini'nin isabeti yüksek, ama erişilebilirliği aynı saat içinde bile değişti. Zaman aşımları ve HTTP 503 yüzünden
bir koşuda hiç cevap veremedi. Canlı sistem bu yüzden yedekli çalışıyor.

## AI Ajan Beyanı

**Kullanılan araç:** Claude Code (kodlama ajanı).

**Ajanı nerede kullandım:**
- Tasarım ve SPEC taslağı.
- Karar motoru, Vercel fonksiyonları ve arayüz kodu.
- Damıtma araçları (`tools/`).
- Testler ve eval koşucusu.

**Kendi kararlarım ve işlerim:**
- Alanı (ilk yardım) seçtim.
- 33 klibin hepsini gömülü oynatıcıda izleyip onayladım.
- OpenRouter, Google AI Studio ve Vercel hesaplarını kurdum.
- Hocanın "ücretsiz katman yeterli" notu üzerine LLM katmanını ücretsiz Gemini'ye taşıma kararını verdim. Ölçümde güvenilmez çıkınca da Qwen'i yedek olarak tutma kararını verdim.

**Ajanın "bitti" dediği ama bitmemiş durumlar ve nasıl fark ettik:**

1. **Klip başlığı yanlıştı.** Ajan `TIKANMA_COCUK` klibine "1–8 yaş çocukta tam tıkanma" başlığını yazmış ve katalogu hazır saymıştı. Klip onay sayfasında videoyu izlerken, videonun çocuk ile yetişkini aynı şekilde gösterdiğini **ben fark ettim**. Başlık düzeltildi. Altın set ilk kez çalıştırılmadan önce yetişkin tıkanma sorularına bu klip kabul edilebilir seçim olarak eklendi.
2. **Canlı sitede Gemini çalışmıyordu.** Vercel kurulumu "tamam" görünüyordu ve site açılıyordu, ama sistem "önce ücretsiz Gemini" yerine yalnızca Qwen'i kullanıyordu. `curl.exe https://repli-qa-odev.vercel.app/api/health` çıktısında yalnızca `qwen` vardı: Vercel'de `GEMINI_API_KEY` boş kaydedilmişti. Değeri düzelttim ve aynı komutu **kendim çalıştırıp** `gemini-flash-lite-latest → qwen/qwen3.7-flash` gördüğümü doğruladım.
3. **"Kırmızı" denen testler aslında yeşildi.** Ajan iki kez, zaten geçen testleri TDD için "kırmızı" diye (`xfail strict`) commit'lemeye çalıştı: yanlış pozitif tuzakları ve Gemini'nin 4xx'te yedeğe geçmemesi. `git commit` sırasında pre-commit kancasının çalıştırdığı `pytest` bunu yakaladı ve commit'i engelledi. İşaret yalnızca gerçekten kırmızı testlere bırakıldı. Takımın tamamını `python -m pytest` ile kendim de çalıştırdım: 90/90 yeşil.
4. **"Yedekli istek çalışıyor" denen ilk ayar canlıda yetmiyordu.** Gemini için 1 sn, sonra 0,6 sn bekleyip yedeğe geçmek, Qwen'in ~1,6 sn'siyle birlikte 2,5 sn bütçeyi aşıyordu. Bunu canlı sitedeki bir zaman aşımı ve `python eval.py` ölçümü gösterdi (altın %84,8). Gecikme 200 ms'ye çekildi; ölçüm %93,9 ve p95 2,05 sn oldu.
