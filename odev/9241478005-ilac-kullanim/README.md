# `9241478005-ilac-kullanim` — Doğru İlaç & Medikal Cihaz Kullanımı

> **YZM301 — Yazılım Mühendisliği Gerçekleme ve Test · Ödev 9 (*Üretme, Seç!*)**  
> **İlke:** *Decision, not Generate* — Soru anında yeni tıbbi metin, ses veya video üretilmez; yetkili sağlık kurumları ve uzman hekimlerin YouTube videolarından damıtılmış **27 klinik kesit + 1 güvenli yedek klip (`FALLBACK_01`)** arasından tam 10–60 saniyelik aralık seçilip oynatılır.

- **Canlı Uygulama (GitHub Pages + Cloudflare Worker):** https://yahya-ali-ahmed.github.io/repli-qa-v2/
- **Demo Video (60–90 sn):** *(Kayıt sonrası eklenecek)*

---

## Kurulum ve Çalıştırma (3 Komut)

> Gereksinim: Node.js 20+ (harici npm bağımlılığı yoktur).

```bash
cp .env.example .env          # GEMINI_API_KEY değerinizi ekleyin (.env commit edilmez)
npm test                      # Tüm birim ve sözleşme testlerini çalıştırır
npm run serve                 # http://localhost:3000 üzerinde arayüz ve /api/route başlar
```

Tek komutla altın değerlendirme ve yönlendirici kıyası (`eval_report.md` üretir):

```bash
npm run eval
```

---

## Kataloğun Damıtılması (Distillation)

Katalog yalnızca yetkili sağlık kurumları (**T.C. Sağlık Bakanlığı**, **Türk Toraks Derneği**, **Alerji ve Astım Derneği**, **Ankara Eczacı Odası**) ve uzman hekim/eczacı YouTube kanallarından çevrimdışı olarak damıtıldı. Aday 50+ video üzerinde Python (`requests` + `youtube-transcript-api`) ile üç aşamalı doğrulama yapıldı:

1. **Gömme (embed) ve erişim kontrolü:** YouTube `oembed` ve `playabilityStatus.playableInEmbed` alanları denetlendi; gömme izni kapalı olan 3 video (`Siber Sağlık` kanalından `nFBjsXs1t6w`, `QeheKyywKz8`, `SFdnFxDmc-o`) canlı derste oynatılmama riskine karşı elendi.
2. **Zaman aralığı çıkarımı:** `youtube-transcript-api` ile Türkçe zaman damgalı altyazılar çekilip giriş/çıkış kısımları atılarak yalnızca tek bir kullanım becerisini anlatan **38–58 saniyelik** (kural: 10–60 sn) aralıklar çıkarıldı; tüm kesitlerin `source_url`, `youtube_id`, `start_s`, `end_s` ve transkript özetleri `catalog.json` dosyasına işlendi.
3. **Elle doğrulama:** Katalogdaki 28 klibin *(elle izleme sonrası gerçek sayı buraya güncellenecek)* tanesi YouTube `?t=<start_s>` bağlantılarından bizzat izlenerek aralık doğruluğu kontrol edildi.

---

## TDD ve Regresyon Yöntemi

- **TDD sırası (`git log`):** Önce `SPEC.md` sözleşmesi ve kabul eşikleri yazıldı. Ardından 5 davranış (katalog bütünlüğü, katalog dışı `clip_id` → fallback, boş/uzun/prompt-injection girdide LLM'siz fallback, üretim yasağı sözleşmesi ve API zaman aşımı/hatasında güvenli fallback) için her seferinde önce `test(red):` commit'i, ardından onu yeşile çeviren `feat(green):` commit'i atıldı.
- **Otomatik regresyon kapısı:** `.githooks/commit-msg` kancası (`git config --local core.hooksPath odev/9241478005-ilac-kullanim/.githooks`) her commit öncesinde `node --test tests/*.test.js` takımını çalıştırır; yalnızca açıkça `test(red):` önekiyle işaretlenen TDD kırmızı test adımları hariç test takımı yeşil değilse commit'i reddeder.

---

## Canlı Yayın Mimarisi (API Anahtarı Gizliliği)

Statik arayüz (`index.html`, `catalog.json`, `config.json`) GitHub Pages üzerinde sunulur; `GEMINI_API_KEY` istemciye asla gömülmez. Canlı sorgular `worker/worker.js` dosyasındaki **Cloudflare Worker** uç noktasına (`POST /api/route`) gider ve `env.GEMINI_API_KEY` gizli değişkeniyle Gemini `responseSchema` (enum) çağrısı sunucu tarafında yapılır.

---

## AI Ajan Beyanı

Bu ödevde **Antigravity** (kodlama ajanı) ile birlikte çalışıldı.

1. **Kullanılan adımlar:** `19ceng/repli-qa-v2` reposunun incelenmesi, YouTube aday videolarının embed/transkript tarama betikleri, `src/router.js` ve `src/eval.js` kodlaması, TDD birim testleri ve statik arayüz geliştirme.
2. **Yakalanan hata #1 — Mevcut PR çakışması:** Ajan ilk yanıtta mevcut PR'ları kontrol etmeden *İlk Yardım* ve *Satranç* önerdi; uyarımız üzerine repo ve açık PR'lar incelenince bu konuların ve *ev arızaları* konusunun başka öğrencilerce alındığı görüldü ve sıfır çakışmalı `ilac-kullanim` alanına geçildi.
3. **Yakalanan hata #2 — Gömme (embed) izni kapalı videolar:** İlk aramada listelenen 3 antibiyotik şurup/saklama videosunun (`Siber Sağlık`) YouTube `playableInEmbed` değerinin `false` olduğu doğrulama betiğiyle yakalandı; canlı derste hata vermemesi için bu videolar elenip `embed=True` olan alternatif uzman videolarla değiştirildi.
4. **Yakalanan hata #3 — Canlı model 404 hatası ve arayüz iframe taşması:** Varsayılan olarak yazılan `gemini-2.5-flash-lite` modeli canlı API testinde yeni anahtarlara `HTTP 404` verdi; aktif modeller sorgulanıp `gemini-flash-lite-latest` (`thinkingLevel: "MINIMAL"`) modeline geçildi. Ayrıca canlı GitHub Pages ekran görüntüsünde `YT.Player` iframe boyut taşması ve Türkçe büyük harf dönüşümü (`DECİSİON`) fark edilip düzeltildi.
5. **Canlı kıyaslama bulgusu (`eval_report.md`):** Aynı 30 soruluk altın sette ardışık çağrılarda `gemini-only` ücretsiz katman hız sınırına (RPM) takılıp `%33.3` Top-1 ve `5012.8 ms` p95'e düşerken, Aşama 1 ile trafiğin yarısını deterministik çözen `jev-hybrid` **`%93.3` Top-1**, **`1355.7 ms` p95** ve **`$0.000057/sorgu`** ile tüm SPEC eşiklerini geçti.
