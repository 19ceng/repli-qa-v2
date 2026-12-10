# DrawSelect (`241478076-drawselect`)

> **YZM301 — Yazılım Mühendisliği Gerçekleme ve Test** · Öğrenci No: `241478076`  
> Çizim teknikleri sorularını analiz ederek önceden hazırlanmış YouTube eğitim videolarından en uygun **10–60 saniyelik** bölümü seçen **Decision, not Generate** yönlendirme sistemi.

---

## 1. Proje Tanımı
**DrawSelect**, karakalem ve dijital çizim teknikleri (ışık-gölge, perspektif, jest ve figür, anatomi/portre, çizgi ağırlığı ve tarama, kompozisyon) hakkında sorulan doğal dil sorularını analiz ederek `catalog.json` içinde yer alan YouTube eğitim videolarının ilgili **10–60 saniyelik** zaman aralığını seçen hafif bir karar yönlendiricisidir.

## 2. Yaklaşım: Decision, not Generate
DrawSelect'in temel ilkesi **"Decision, not Generate"** yaklaşımıdır:
- Kullanıcı soru sorduğunda **yeni video, ses, avatar veya serbest metinli eğitim cevabı üretilmez**.
- Yönlendirici (`src/router.py`) yalnızca katalogdaki mevcut `clip_id` kimliklerinden birini seçer ve `SPEC.md` sözleşmesine uygun JSON kararı (`clip_id`, `confidence`, `reason`, `fallback`, `layer`, `latency_ms`) döndürür.
- Boş girdiler ve prompt-injection girişimleri LLM çağrısı yapılmadan doğrudan `FALLBACK_01` kararına yönlendirilir.
- Katalog dışı bir `clip_id` veya serbest eğitim metni üretilmeye çalışıldığında doğrulama katmanı bunu reddeder ve yalnızca güvenli `FALLBACK_01` döndürür.

## 3. Damıtma Yöntemi (Distillation)
*(Bu bölüm ileride canlı LLM logları ve belirsiz sorgu verileri toplandıktan sonra doldurulacaktır.)*
- **Amaç (Planlanan):** Belirsiz sorgularda büyük/orta ölçekli öğretmen LLM'den (`layer: "llm"`) alınan doğru `clip_id` kararlarını ve eş anlamlı kalıplarını deterministik ön-filtre kurallarına / daha küçük hızlı öğrenci modele (`layer: "keyword"`) damıtarak gecikmeyi ve sorgu başı maliyeti düşürmek.
- **Toplanacak Veriler (Planlanan):** *(İleride doldurulacak)*
- **Damıtma Akışı (Planlanan):** *(İleride doldurulacak)*
- **Öncesi / Sonrası Karşılaştırma (Planlanan):** *(İleride doldurulacak)*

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
- [catalog.json](catalog.json) — 10–60 sn YouTube çizim eğitimi klip kataloğu (`FALLBACK_01` dahil 14 kayıt)
- [src/catalog.py](src/catalog.py) — Katalog yükleyici ve `clip_id` doğrulayıcı
- [src/router.py](src/router.py) — Boş girdi/güvenlik ön-filtresi, anahtar kelime katmanı, opsiyonel LLM ve güvenli fallback
- [src/server.py](src/server.py) — `/api/health`, `/api/catalog`, `/api/route` uç noktaları ve web arayüzü sunucusu
- [web/](web/index.html) — YouTube zaman damgalı segment oynatıcı ve karar JSON paneli
- [tests/golden_eval.json](tests/golden_eval.json) — 28 soruluk (`normal`, `boundary`, `adversarial`, `repeat`) altın eval seti
- [tests/run_eval.py](tests/run_eval.py) ve [eval_report.md](eval_report.md) — Eval koşucusu ve ölçülen deterministik metrik raporu

## 6. AI Ajan Beyanı
- **Kullanılan araç:** Antigravity kodlama ajanı ile repository hazırlığı, eski Git Rescue içeriğinin temizlenmesi, `SPEC.md` yazımı, TDD döngüsü (`test_router.py` → `src/catalog.py` & `src/router.py`), `catalog.json`, `golden_eval.json`, `src/server.py` ve `web/` iskeleti geliştirildi.
- **Yakalanan ve düzeltilen hatalar:**
  1. İlk TDD test koşumunda yerel `src/` henüz oluşturulmadığı için Python'un sistem yolundaki başka bir `src` paketini çözmeye çalışması tespit edilerek yerel `src/__init__.py` ve `PROJECT_ROOT` yol önceliği eklendi.
  2. `tests/test_server_and_catalog.py` içinde `from tests.run_eval` ifadesinin global ortamdaki `ultralytics` `tests` paketiyle çakışması yakalanıp `TESTS_DIR` yolunun öne alınmasıyla izole edildi.
  3. Yerel HTTP sunucu testinde sandbox proxy ayarlarının `127.0.0.1` `urllib` çağrısını `HTTP 400` hatasına düşürmesi yakalanıp `http.client.HTTPConnection` kullanımıyla düzeltildi.
  4. Eski Git Rescue medya üretim scriptleri ve domain varlıkları commit geçmişi korunarak temizlendi ve DrawSelect kurallarıyla değiştirildi.
