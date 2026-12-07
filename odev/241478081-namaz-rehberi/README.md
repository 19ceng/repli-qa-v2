# 🌙 Minik Namaz Rehberi · `repli-qa v2` (Ödev 9)

Çocuk namazla ilgili bir soru yazar. Sistem **yeni bir cevap üretmez**: YouTube'daki hazır videolardan damıtılmış 37 parçalık katalogdan soruya karşılık gelen **tek parçayı seçer** ve onu tam aralığında (10–60 sn) oynatır. Karar verilirken bekleme döngüsü oynar. Klibin yanında kaynak linki, "Neden seçildi?" satırı, karar katmanı (`keyword` / `llm` / `fallback`) ve gecikme görünür.

- **Canlı uygulama:** **https://repli-qa-241478081-namaz-rehberi.vercel.app**
- **Demo video (60–90 sn):** **(link buraya eklenecek)**
- Alan, kaynak havuzu, JSON sözleşmesi ve kabul eşikleri: [`SPEC.md`](SPEC.md) · Ölçüm: [`eval_report.md`](eval_report.md)

## Yerel kurulum (3 komut)

Python 3.10+ yeterli, harici paket gerekmez.

```bash
cp .env.example .env          # isteğe bağlı: OPENROUTER_API_KEY ekleyin (boşsa yalnızca anahtar kelime katmanı çalışır)
python3 src/server.py         # http://localhost:8000
python3 eval.py               # altın set ölçümü -> eval_report.md
```

Testler: `python3 -m unittest discover -s tests -v`

## Canlı yayın (Vercel, ücretsiz katman)

1. vercel.com'a GitHub hesabıyla girin → **Add New → Project** → fork'unuzu (`repli-qa`) seçin.
2. **Root Directory:** `odev/241478081-namaz-rehberi` · **Framework Preset:** Other · Build komutu boş.
3. **Environment Variables:** `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` (canlıda: NVIDIA Nemotron 3.5 Super VL, ücretsiz) ve düşünen modeller için `OPENROUTER_REASONING_OFF=1`.
   Ardından **Settings → Environments → Production → Branch Tracking** = `odev9/241478081-namaz-rehberi`.
4. Deploy. Statik `index.html` + `catalog.json` doğrudan sunulur, karar `api/route.py` serverless fonksiyonunda verilir. **API anahtarı tarayıcıya hiç gönderilmez.**

## Mimari

| Dosya | Görev |
|---|---|
| `catalog.json` | Damıtılmış katalog: `clip_id`, `source_url`, `start_s`, `end_s`, `title`, `transcript`, `tags` (+ uzun konular için `next`/`continues`) |
| `src/router.py` | Deterministik ön katman (boş/uzun girdi, saldırı, konu dışı, hüküm sorusu, namaz yapısı kuralı, anahtar kelime) → LLM → güvenli fallback |
| `src/llm.py` | OpenRouter seçici: istemde yalnızca soru + `clip_id | başlık | etiket`; çıktı JSON şeması/enum ile kısıtlı; token ve $ ölçümü |
| `api/route.py` | Vercel serverless uç noktası (`POST /api/route`) |
| `src/server.py` | Aynı uç noktayı sunan yerel sunucu |
| `index.html` | Bekleme döngüsü, YouTube gömülü oynatıcı (`start_s`–`end_s`), "Devamını izle", şeffaf yan panel |
| `eval.py` | Tek komutluk eval; `--compare-modes` (anahtar kelime vs JEV) ve `--compare A B` (iki model) |
| `githooks/commit-msg` | Regresyon kapısı (aşağıda) |

## Kataloğu nasıl damıttık?

Her konu için YouTube'da çocuklara yönelik namaz videoları arandı. Uygun olanları videoyu izleyerek seçtik, sorunun cevabının geçtiği aralığın başlangıç ve bitişini **videoyu izleyerek elle** belirledik. Bu, 20 kaynak videodan 37 parça demek. 60 saniyeyi aşan 5 konu (abdest, hazırlık, son oturuş, ikindi/yatsı sünnetinin 3.–4. rekâtı, vitir) ardışık parçalara bölündü. Yönlendirici ilk parçayı seçiyor, sonraki parça "Devamını izle" ile oynuyor. 10 saniyenin altındaki 4 aralık 10 saniyeye tamamlandı. Her parçanın süresi `tests/test_catalog.py` ile otomatik denetleniyor.

**Transkriptler hakkında dürüst not:**
- Sure kliplerinde transkript, okunan surenin kendisidir.
- Kendi ürettiğimiz 4 güvenli klipte, ekranda yazan metnin birebir aynısıdır.
- Diğer kliplerin transkriptleri kodlama ajanının yazdığı **içerik özetleridir**, videodaki konuşmanın kelimesi kelimesine dökümü değildir. Özetlerin videolarla uyuştuğunu izleyerek kontrol ettik. YouTube altyazılarından birebir döküm almak bir sonraki iyileştirme.

Etiketler (`tags`) aksansız, küçük harfli anahtar ifadelerdir ve hem anahtar kelime katmanında hem LLM isteminde kullanılır.

## Regresyon: her commit'ten önce yeşil takım

`githooks/commit-msg` her commit'te **tüm** test takımını çalıştırır. Takım kırmızıysa commit reddedilir.

Tek istisna TDD'nin kırmızı adımıdır. Mesajı `test(red):` ile başlayan commit, yeni yazılmış ama henüz kodu olmayan testi kayda geçirmek için kırmızı takımla atılabilir. Hemen ardından gelen `feat(...)` commit'i takımı yeşile döndürür. `git log` geçmişinde bu çiftler görünür:

```bash
git config core.hooksPath odev/241478081-namaz-rehberi/githooks   # kurulum (repo kökünde, bir kez)
git log --oneline                                                 # test(red) -> feat çiftleri
```

TDD ile yazılan davranışlar:
- katalog sözleşmesi (10–60 sn, kaynak linki)
- **üretim yasağı** (cevapta içerik alanı yok, TTS yok)
- **boş girdi LLM'e gitmeden fallback** + katman adları
- **katalog dışı `clip_id` → fallback**
- çok uzun girdi
- JSON şemalı LLM seçici ve maliyet ölçümü
- eval raporu
- serverless uç nokta

## AI Ajan Beyanı

> ⚠️ Bu maddeleri ajan, bu çalışmada gerçekten yaşananlardan derledi. Teslimden önce okuyun, kendi deneyiminize göre düzeltin veya ekleyin.

- **Ajanı hangi adımda kullandım?** Kodun tamamında (yönlendirici, LLM seçici, Vercel uç noktası, arayüz), testlerde, eval koşucusunda, `clips.json` → `catalog.json` dönüşümünde ve 4 güvenli klip videosunun (yazılı animasyon) çevrimdışı üretiminde. Videoları ve aralıkları ben seçtim; klip yapısına (rekât rekât bölme, ilk oturuş ayrımı) ben karar verdim.
- **Ajanın "bitti" dediği ama bitmemiş bir durum:** Ajan rekât kliplerini eklediğini söyledi. `clips.json`'u okuduğumda `ILK_OTURUS_02` klibinin anahtar kelimelerinin tamamen boş olduğunu, farz 3.–4. rekât kelimelerinde "farz" geçmediğini gördüm. Ayrıca sünnetlerin 3. rekâtını tek klipte toplamıştı. Oysa öğlenin ilk sünnetinde Sübhâneke okunmaz, ikindi ve yatsının sünnetinde okunur. Ajana düzelttirdim; doğruluğu `python3 -m unittest discover -s tests` ile kontrol ettim (bu ayrım için yeni testler eklendi).
- **Canlıda ortaya çıkan, testlerin yakalamadığı hata:** Ajan LLM seçicinin hazır olduğunu ve testlerin geçtiğini söyledi; testler sahte sunucu cevabıyla yeşildi. Canlı linkte "Namazda gülersem ne olur?" diye sorduğumda gerekçe satırında önce `AttributeError: 'NoneType' object has no attribute 'find'`, düzeltmeden sonra `TimeoutError` gördüm. Seçtiğim ücretsiz model önce düşünüp sonra cevap veriyordu: 80 token'lık bütçe düşünmeye yetmiyordu, düşünme süresi de 2,5 sn sınırını aşıyordu. Her iki hata için önce kırmızı test yazıldı, sonra düzeltildi (`git log`'daki `test(red)` → `fix`/`feat` çiftleri). Üçüncü denemede `llm` katmanı 819 ms'de çalıştı.
- **Ajanın ödev 8'de verdiği bir karar bu hafta kurala aykırı çıktı:** Ajan, videosu olmayan kliplerde metni tarayıcıda sesli okuyan (TTS) bir yedek kurmuştu ve sorun görmemişti. Ödev 9 kuralları TTS'i "soru anında üretim" sayıyor. Kaldırıldı; artık `tests/test_no_generation.py` arayüzde `speechSynthesis` geçmediğini denetliyor.
- **Ödev 8 teslimi:** Ajan klasörün hazır olduğunu söyledi. GitHub'a sürükleyip yüklerken 11 dosya saydım, 13 olmalıydı. `.env.example` ve `.gitignore` atlanmıştı. `python3 .github/scripts/evaluate_pr.py --base ... --head ...` 95/100 verdi (`.env.example bulunamadı`). Dosyaları ayrıca ekleyip 100/100'e çıkardım.
- **Test dosyalarındaki değişiklikler** (ajan testi kolaylaştırmasın diye):
  - `test_router.py`'de eski katman adları (`guard`/`rules`) yenileriyle değiştirildi.
  - Klip sayısı eşiği 12'den 20'ye **yükseltildi**.
  - Hiçbir doğrulama gevşetilmedi. Ayrıntılar PR açıklamasında.
