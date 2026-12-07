# FlowRep v2 — Siber Güvenlik Repli-QA (`251478051-flowrep`)

> **Decision, not Generate:** Soru anında hiçbir metin, ses veya video üretilmez; damıtılmış 23+1 kliplik `catalog.json` içinden en uygun **10–60 saniyelik** YouTube klibi seçilip `start_s`–`end_s` aralığında oynatılır.

## Kurulum ve Çalıştırma (3 Komut)

```bash
cp .env.example .env
python3 tests/test_router.py && python3 src/eval_runner.py
python3 src/server.py
```

Canlı yayında Vercel üzerinden `api/route.py` ve `api/catalog.py` serverless fonksiyonları kullanılır; `OPENROUTER_API_KEY` yalnızca Vercel ortam değişkenlerinde tutulur.

## Katalog Damıtma Süreci
Katalogdaki 23 siber güvenlik klibi ve 1 fallback kaydı (`catalog.json`), NetworkChuck, IBM Technology, Hussein Nasser, Hayk Simonyan, Studying With Alex, ByteByteGo, Fireship, BitSec, Sixpon ve DarkCode kanallarındaki uzun eğitim videolarının transkriptleri taranarak damıtıldı. Her kavram için doğrudan konunun anlatıldığı **23–56 saniyelik** `start_s`–`end_s` aralıkları belirlendi ve tüm kliplerin orijinal `source_url` bağlantıları ile transkript özetleri tek tek elle doğrulandı.

## Regresyon Testi Yöntemi
Her commit öncesinde hem `python3 tests/test_router.py` birim test takımının hem de `python3 src/eval_runner.py` altın set koşucusunun hatasız (yeşil) tamamlanması zorunlu tutulur. Yerel geliştirme ortamında `.git/hooks/pre-commit` kancasına `python3 odev/251478051-flowrep/tests/test_router.py` komutu bağlanarak kırmızı testle commit atılması engellenir.

## AI Ajan Beyanı
- **Kullanılan Adımlar:** `catalog.json` YouTube transkript aralıklarının çıkarılması, `src/router.py` OpenRouter `json_schema` entegrasyonu, `index.html` YouTube embed oynatıcı geçişi ve `tests/golden_eval.json` Türkçe karaktersiz/argo varyasyonlarının hazırlanmasında kodlama ajanından yararlanıldı.
- **Eksik/Yanlış Tamamlanan Durumlar:** Ödev 8 aşamasında ajan `index.html` içinde gerçek YouTube klibi yerine canvas dalgası çizip metin göstermiş ve lokal sunucuyla yetinmişti; ayrıca Ödev 9'da `layer` alanı ile maliyet hesabının eksik olduğu görüldü.
- **Fark Etme Yöntemi:** Ödev 9 isterleri ve `python3 tests/test_router.py && python3 src/eval_runner.py` çıktısı elle kontrol edilerek eksik katman/maliyet metrikleri ve embed oynatıcı düzeltildi.
- **Test Değişiklikleri:** TDD sırası için `tests/test_router.py` içine katalog dışı ID fallback, boş girdi (LLM çağrısız) ve üretim yasağı testleri eklendi; `tests/golden_eval.json` 28 soruya genişletildi.
