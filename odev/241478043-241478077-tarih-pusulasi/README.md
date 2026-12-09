# Tarih Pusulası · `repli-qa v2` (`241478043-241478077-tarih-pusulasi`)

> **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test (Ödev 9 · **Üretme, Seç!**)  
> **Ekip:** Yasemin Artun (`241478043`) · Melike Aydemir (`241478077`)

Bu proje, soru geldiğinde sıfırdan metin/ses/video **üretmeyen**, yalnızca önceden damıtılmış 23 gerçek tarih kesiti (`10–60` sn) arasından en uygun parçayı **seçip** orijinal `start_s–end_s` aralığında oynatan JEV System-1 karar motorudur.

---

## Kurulum ve Çalıştırma (3 Komut)

```bash
cp odev/241478043-241478077-tarih-pusulasi/.env.example odev/241478043-241478077-tarih-pusulasi/.env
python odev/241478043-241478077-tarih-pusulasi/eval.py
python odev/241478043-241478077-tarih-pusulasi/src/server.py
```

Yerel tarayıcı adresi: `http://127.0.0.1:8080/`  
Canlı Vercel dağıtımı için Vercel'de **Root Directory** olarak `odev/241478043-241478077-tarih-pusulasi` seçilir ve `GEMINI_API_KEY` (opsiyonel olarak `GEMINI_MODEL=gemini-3.5-flash-lite`) Vercel *Environment Variables* alanına eklenir. İstemciye hiçbir API anahtarı gömülmez; tüm çağrılar `api/route.py` serverless fonksiyonundan geçer.

---

## Katalog Damıtma Süreci

`catalog.json` içindeki **22 konu klibi + 1 yedek klip (toplam 23 kesit)** gerçek YouTube tarih yayınlarından (*Fatih Altaylı*, *Teke Tek Bilim*, *Atatürk Kaynakçası*, *İlber Ortaylı*) damıtılmıştır. Başlangıçta otomatik altyazı çekmek için `youtube-transcript-api` ve `captionTracks` (`fmt=json3`) denendi ancak YouTube'un `timedtext` uç noktası `HTTP 429` hız sınırı döndürdüğü için, her adayın `ytInitialPlayerResponse` meta verisi (`playableInEmbed == true`, `status == OK`, `lengthSeconds`) ve `oEmbed` çıktısı Python ile doğrulandı; açıklamalardaki gerçek bölüm zaman damgalarından (`start_s`) 45–50 saniyelik aralıklar (`end_s = start_s + 50`) çıkarıldı ve 23 klibin tamamının konu başlığı, transkript özeti ve etiketleri elle kontrol edilip oynatılabilirliği doğrulandı.

---

## TDD ve Regresyon Testi Yöntemi

Geliştirme **Sommerville 8.2 TDD** sırasıyla yürütüldü (`git log` geçmişinde görülebilir):
1. Katalog dışı `clip_id` fallback davranışı (önce kırmızı test commit'i, ardından gerçekleme commit'i)
2. Boş/saldırı/açık anahtar kelime girdilerinin LLM'e gitmeden ön-katmandan çözülmesi (kırmızı test → yeşil gerçekleme)
3. Üretim yasağı sözleşmesi (`ALLOWED_RESPONSE_KEYS`), `clip_id` enum/şema seçici ve token/maliyet ölçümü (kırmızı test → yeşil gerçekleme)

Her yeni özellik veya refactoring commit'inden önce tam test takımı yerel regresyon kontrolü olarak çalıştırılmıştır:
```bash
pytest -p no:cacheprovider -v odev/241478043-241478077-tarih-pusulasi/tests/test_router.py
```

---

## Demo Video & Canlı Yayın

- **Canlı Uygulama (Vercel):** https://tarih-pusulasi-eight.vercel.app *(giriş gerektirmeden gizli pencerede çalışır, `GEMINI_API_KEY` sunucu tarafında korunur)*
- **60–90 sn Demo Video:** *(Yeni demo video bağlantısı buraya eklenecek)*

---

## AI Ajan Beyanı

1. **Kullanılan adımlar:** Antigravity kodlama ajanı `SPEC.md`, YouTube `playableInEmbed` / bölüm tarama betikleri, `catalog.json`, TDD birim testleri, `src/router.py`, `api/route.py`, `index.html` ve `eval.py` bileşenlerinin geliştirilmesinde kullanıldı.
2. **Yakalanan eksikler / hatalı varsayımlar:**
   - **Otomatik transkript varsayımı:** Başlangıçta `youtube-transcript-api` ile tüm altyazıların otomatik çekileceği varsayıldı; ancak çalıştırıldığında `ParseError` ve `HTTP 429` hatası alındığı görülünce `ytInitialPlayerResponse` bölüm zaman damgalarına ve elle etiket/özet doğrulamasına geçildi.
   - **Gemini model adı güncellemesi:** Önceki aşamada varsayılan yazılan `gemini-2.5-flash` modelinin yeni anahtarlarda `404` verdiği gerçek API isteği çalıştırıldığında tespit edildi ve güncel `gemini-3.5-flash-lite` modeline geçildi.
   - **Testlerin kolaylaştırılmaması:** TDD kırmızı testler gerçekten `ModuleNotFoundError` / `AssertionError` / `ImportError` üretirken commit'lendi; ardından gerçekleme yapılarak tüm testlerin yeşil geçtiği doğrulandı.
3. **Doğrulamada kullanılan komutlar:** `pytest -p no:cacheprovider -v odev/241478043-241478077-tarih-pusulasi/tests/test_router.py`, `python odev/241478043-241478077-tarih-pusulasi/eval.py` ve `python .github/scripts/evaluate_pr.py --base v2/main --head HEAD`.
