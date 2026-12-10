# DrawSelect (`241478076-drawselect`)

> **YZM301 — Yazılım Mühendisliği Gerçekleme ve Test** · Öğrenci No: `241478076`  
> Çizim teknikleri sorularını analiz ederek önceden hazırlanmış YouTube eğitim videolarından en uygun **10–60 saniyelik** bölümü seçen **Decision, not Generate** yönlendirme sistemi.

---

## 1. Proje Tanımı
**DrawSelect**, karakalem ve dijital çizim teknikleri (ışık-gölge, perspektif, jest ve figür, anatomi/portre, çizgi ağırlığı ve tarama, kompozisyon) hakkında sorulan doğal dil sorularını analiz ederek `catalog.json` içinde yer alan YouTube eğitim videolarının ilgili **10–60 saniyelik** zaman aralığını seçen hafif bir karar yönlendiricisidir.

- **Canlı Uygulama (Vercel):** https://repli-qa-neon.vercel.app/
- **Demo Videosu (66.9 sn, H.264 MP4):** https://github.com/Zeki-wq/repli-qa/blob/odev9/241478076-drawselect/odev/241478076-drawselect/demo/drawselect-demo.mp4 (yerel: [demo/drawselect-demo.mp4](demo/drawselect-demo.mp4))
- **Pull Request:** https://github.com/19ceng/repli-qa-v2/pull/28

## 2. Yaklaşım: Decision, not Generate
DrawSelect'in temel ilkesi **"Decision, not Generate"** yaklaşımıdır:
- Kullanıcı soru sorduğunda **yeni video, ses, avatar veya serbest metinli eğitim cevabı üretilmez**.
- Yönlendirici (`src/router.py`) yalnızca katalogdaki mevcut `clip_id` kimliklerinden birini seçer ve `SPEC.md` sözleşmesine uygun JSON kararı (`clip_id`, `confidence`, `reason`, `fallback`, `layer`, `latency_ms`) döndürür.
- Boş girdiler ve prompt-injection girişimleri LLM çağrısı yapılmadan doğrudan `FALLBACK_01` kararına yönlendirilir.
- Katalog dışı bir `clip_id` veya serbest eğitim metni üretilmeye çalışıldığında doğrulama katmanı bunu reddeder ve yalnızca güvenli `FALLBACK_01` döndürür.

## 3. Damıtma ve Kaynak Havuzu Kaydı
### Kaynak Havuzu (Doğrulanmış YouTube Klipleri)
`catalog.json` içinde toplam **22 kayıt** (**21 normal eğitim klibi + 1 `FALLBACK_01` klibi**) yer almaktadır. Hiçbir video indirilmemiş, yeniden yüklenmemiş veya MP4 üretilmemiştir; yalnızca orijinal YouTube URL'leri ve **10–60 saniyelik** zaman aralıkları indekslenmiştir.

- **Kullanılan YouTube Kanalları (11 kanal):**
  1. `Proko` (8 normal klip + 1 `FALLBACK_01`)
  2. `Marco Bucci` (3 normal klip)
  3. `Circle Line Art School` (2 normal klip)
  4. `Love Life Drawing` (1 normal klip)
  5. `Sketching Scottie` (1 normal klip)
  6. `Koosje Koene | Draw Tip Tuesday` (1 normal klip)
  7. `Alphonso Dunn` (1 normal klip)
  8. `Marc Brunet` (1 normal klip)
  9. `BüskenArt` (1 normal klip)
  10. `Artwod` (1 normal klip)
  11. `Piper Creates Chaos` (1 normal klip)
- **Kataloglanan Videolar (20 benzersiz YouTube videosu):**
  - `V3WmrWUEIJo` (*Shading Light and Form - Basics* — `SPHERE_SHADING_01`, `CAST_SHADOW_01`, `FALLBACK_01`)
  - `xcCJ2CU-bFw` (*Light and Shadow - 10 Minutes To Better Painting - Episode 6* — `VALUE_SCALE_01`)
  - `DQ5QF0q4QqQ` (*The Shading Lesson That Made My Art Career Possible* — `LIGHT_SOURCE_01`)
  - `IEcCAQrTiwE` (*One-Point Perspective Street Drawing Narrated for Beginners* — `ONE_POINT_PERSP_01`)
  - `ixE0y1kUNzA` (*How to Draw Two-Point Perspective Buildings: Step-by-Step* — `TWO_POINT_PERSP_01`)
  - `01Tktv3sJMM` (*How to Draw Above and Below Eye Level* — `HORIZON_VANISHING_01`)
  - `PdtDtGBu-Dc` (*How to Draw Cylinders and Ellipses* — `ELLIPSE_CYLINDER_01`)
  - `B9ECTlgMKFY` (*Complex Perspective Starts by Drawing a Cube* — `CUBE_FORM_01`)
  - `-TqKd2XB844` (*The basic skill that fixes 90% of gesture problems* — `GESTURE_FLOW_01`)
  - `aAmB06cjOYk` (*HOW TO ACTUALLY DRAW FORESHORTENING* — `FORESHORTENING_01`)
  - `wAOldLWIDSM` (*Quickly Draw Heads with the Loomis Method - Part 1* — `PROPORTION_HEAD_01`)
  - `Zs6qlFoPUJs` (*LOOMIS vs REILLY vs ASARO: The Best Head Drawing Method* — `FACIAL_PLANES_01`)
  - `WxXBHG90CRE` (*Improve your sketching with BLIND CONTOUR DRAWING!* — `CONTOUR_DRAWING_01`)
  - `ZJJOBWbvHRs` (*Draw Tip Tuesday - How To: Negative Spaces* — `NEGATIVE_SPACE_01`)
  - `kn_4I6x0Y3I` (*How do you choose the right direction? | Shading with crosshatching Pt 1* — `CROSS_HATCHING_01`)
  - `7m3wGbPMSUY` (*How to Draw with Line Weight* — `LINE_WEIGHT_01`)
  - `te9Efr1VT9U` (*3 Rules for Better Composition in Your Art* — `COMPOSITION_THIRDS_01`)
  - `P0P8iGs2jWI` (*Color Theory Basics for Digital Painters* — `COLOR_WHEEL_01`)
  - `VlVmlshIud0` (*How Color Theory Transforms Your Art* — `COMPLEMENTARY_COLOR_01`)
  - `VoUA8U0xxSY` (*The Simple Color Lesson I Use In All My Paintings* — `WARM_COOL_COLOR_01`)
- **Transkript Çıkarma ve Zaman Aralığı Yöntemi:**
  - `yt-dlp` ile video indirilmeden (`--skip-download`) `.info.json` meta verisi ve `.en.json3` YouTube altyazı/otomatik altyazı zaman damgaları çekildi.
  - Video bölümleri (`chapters`) ve konu anahtar kelimeleri üzerinden **30–55 saniyelik** pencereler (`start_s`, `end_s`) seçildi ve yalnızca bu aralıktaki gerçek konuşma metni `transcript` alanına alındı.
- **Doğrulama Durumu:**
  - **22 / 22 kayıt** URL erişimi, video süresi, YouTube bölüm başlıkları ve `[start_s, end_s]` konuşma metni açısından `yt-dlp` meta/altyazı çıktısı üzerinden doğrulandı.
  - **Otomatik Tarayıcı (`catalog_audit.md`, tek `YT.Player` + `loadVideoById`, `seekTo` yok):** **22 / 22** klip `onReady` verdi; `onError` (`5`/`100`/`101`/`150`/`153`) sayısı **0 / 22**. **2 / 22** klip tam oynatma (başlangıç + `ENDED`), **9 / 22** klip kısmi oynatma (başlangıç `PLAYING`), **11 / 22** klip WebDriver otomatik oynatma sınırı nedeniyle `UNSTARTED` (doğrulanmayı bekleyen) durumunda kaldı.
  - **İnsan Tarafından Manuel Görsel İzleme:** **0 / 22** (otomatik tarayıcı testi manuel görsel izleme olarak sayılmamıştır).

### Damıtma Yöntemi (Planlanan)
*(Canlı LLM çağrıları ve kullanıcı sorgu logları toplandıktan sonra doldurulacaktır.)*
- **Amaç:** Belirsiz sorgularda LLM katmanından (`layer: "llm"`) gelen doğru `clip_id` kararlarını deterministik ön-filtre eş anlamlılarına (`layer: "keyword"`) damıtarak gecikme ve maliyeti azaltmak.
- **Öncesi / Sonrası Karşılaştırma:** *(İleride canlı LLM logları ile doldurulacak)*

## 4. Kurulum ve Çalıştırma (3 Komut)
```bash
cp odev/241478076-drawselect/.env.example odev/241478076-drawselect/.env
python odev/241478076-drawselect/src/router.py "Küre üzerinde gölge ve yarı ton nasıl çizilir?"
python odev/241478076-drawselect/src/server.py
```

### Test ve Eval Komutları
```bash
python -m unittest discover -s odev/241478076-drawselect/tests -p "test_*.py" -v
python odev/241478076-drawselect/tests/run_eval.py
python .github/scripts/evaluate_pr.py --base v2/main --head HEAD
```

## 5. Dosya Yapısı
- [SPEC.md](SPEC.md) — Kesin JSON çıktı sözleşmesi ve geliştirme öncesi kabul eşikleri
- [catalog.json](catalog.json) — 10–60 sn YouTube çizim eğitimi klip kataloğu (`21` normal + `1` fallback = `22` doğrulanmış kayıt)
- [src/catalog.py](src/catalog.py) — Katalog yükleyici, `clip_id` doğrulayıcı ve `build_embed_url` üreticisi
- [src/router.py](src/router.py) — Boş girdi/güvenlik ön-filtresi, anahtar kelime katmanı, opsiyonel LLM ve güvenli fallback
- [src/server.py](src/server.py) — `/api/health`, `/api/catalog`, `/api/route` uç noktaları ve web arayüzü sunucusu
- [api/](api/route.py) & [vercel.json](vercel.json) — Vercel Python Serverless Function uç noktaları ve statik `web/` yapılandırması (`OPENROUTER_API_KEY` yalnızca sunucu tarafında okunur)
- [web/](web/index.html) — YouTube IFrame Player API oynatıcı, durum yönetimi (`UNSTARTED`/`PLAYING`/`PAUSED`/`ENDED`/`BUFFERING`), hata fallback mekanizması ve karar JSON paneli
- [catalog_audit.md](catalog_audit.md) — 22 klip için Playwright + Chrome YouTube IFrame API denetim tablosu
- [tests/golden_eval.json](tests/golden_eval.json) — 36 soruluk (`normal`, `boundary`, `adversarial`, `repeat`) altın eval seti
- [tests/run_eval.py](tests/run_eval.py) ve [eval_report.md](eval_report.md) — Eval koşucusu ve ölçülen deterministik metrik raporu

## 6. AI Ajan Beyanı
- **Kullanılan araç:** Antigravity kodlama ajanı ile repository hazırlığı, eski Git Rescue içeriğinin temizlenmesi, `SPEC.md` yazımı, TDD döngüsü (`test_router.py` → `src/catalog.py` & `src/router.py`), `catalog.json`, `golden_eval.json`, `src/server.py` ve `web/` iskeleti geliştirildi.
- **Yakalanan ve düzeltilen hatalar:**
  1. İlk TDD test koşumunda yerel `src/` henüz oluşturulmadığı için Python'un sistem yolundaki başka bir `src` paketini çözmeye çalışması tespit edilerek yerel `src/__init__.py` ve `PROJECT_ROOT` yol önceliği eklendi.
  2. `tests/test_server_and_catalog.py` içinde `from tests.run_eval` ifadesinin global ortamdaki `ultralytics` `tests` paketiyle çakışması yakalanıp `TESTS_DIR` yolunun öne alınmasıyla izole edildi.
  3. Yerel HTTP sunucu testinde sandbox proxy ayarlarının `127.0.0.1` `urllib` çağrısını `HTTP 400` hatasına düşürmesi yakalanıp `http.client.HTTPConnection` kullanımıyla düzeltildi.
  4. Eski Git Rescue medya üretim scriptleri ve domain varlıkları commit geçmişi korunarak temizlendi ve DrawSelect kurallarıyla değiştirildi.
