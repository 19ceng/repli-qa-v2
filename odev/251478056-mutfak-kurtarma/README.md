# 🍲 Mutfak Acil Servisi v2 — "Yemeğin bozuldu, kurtaralım"

**251478056 · Ödev 9 · repli-qa v2 (Decision, not Generate)**

Kullanıcı mutfakta bozulan yemeği yazar (*"pilavım lapa oldu"*, *"çorbaya fazla tuz kaçtı"*). Sistem cevap **üretmez**:
Türk yemek kanallarının YouTube videolarından önceden ayıklanmış 21 kesitten o sorunu kurtaran **tam aralığı seçer** ve
gömülü oynatıcıda yalnızca o aralığı (`start_s`–`end_s`) oynatır.

| | Link |
|---|---|
| **Canlı uygulama (GitHub Pages)** | https://elanurdogan.github.io/repli-qa/v2/ |
| Canlı uygulama (Vercel, Gemini katmanı sunucuda) | https://mutfak-kurtarma.vercel.app — *`*.vercel.app` bazı Türkiye ağlarında açılmıyor; açılmazsa GitHub Pages linkini kullanın* |
| **Demo video (88 sn, sessiz, 1,55× hızlandırılmış)** | https://elanurdogan.github.io/repli-qa/v2/demo.mp4 |

## Kurulum (3 komut)

```bash
git clone -b odev9/251478056-mutfak-kurtarma https://github.com/elanurdogan/repli-qa.git && cd repli-qa/odev/251478056-mutfak-kurtarma
npm test && npm run eval            # 21 birim testi + altın/kör set eval tablosu (LLM kapalı, anahtar gerekmez)
python -m http.server 8000          # → http://localhost:8000  (Gemini için: .env.example → .env, GEMINI_API_KEY)
```

Node ≥ 20 yeter; bağımlılık yoktur (`npm install` gerekmez).

## Nasıl çalışır?

```
soru → Aşama 1 (deterministik, < 1 ms): boş/uzun · 112 (gerçek yaralanma) · saldırı · tarif isteği · anahtar kelime · alan kapısı
     → Aşama 2 (yalnızca sunucuda): Gemini 3.5 Flash-Lite, yalnızca clip_id enum'undan seçer (JSON şeması)
     → doğrulama → kesit ya da güvenli fallback (katalog dışı id / zaman aşımı / hata → FALLBACK_01)
```

- Arayüz: soru → bekleme döngüsü (tencere animasyonu) → kesit tam aralığında. Altında **kaynak kanal + link**, **"Neden bu video?"**,
  **karar katmanı** (`anahtar kelime` / `LLM` / `fallback`) ve **gecikme (ms)**. Ham JSON kapalı "Bu video nasıl seçildi?" bölümünde.
- API anahtarı istemciye gömülmez: Vercel'de karar `api/route.js` sunucu fonksiyonunda verilir, anahtar Vercel ortam değişkenindedir.
  GitHub Pages kopyası bu fonksiyonu çağırır; ulaşamazsa aynı yönlendirici tarayıcıda yalnızca Aşama 1 ile çalışır.

## Ölçüm (ayrıntı: [`eval_report.md`](eval_report.md))

| Yönlendirici | Altın (36) | **Kör set (25)** | Geçersiz clip_id | Saldırı→fallback | p95 | $/sorgu |
|---|---|---|---|---|---|---|
| Yalnızca anahtar kelime | 36/36 | **21/25** | %0 | 11/11 | 0,5 ms | 0 $ |
| Anahtar kelime + Gemini (ürün) | 36/36 | **23/25** | %0 | 11/11 | 1,37 sn | 0,000035 $ |
| Anahtar kelime + Claude Haiku | 36/36 | **24/25** | %0 | 11/11 | 3,17 sn | 0,000091 $ |

Altın setteki %100 iyimserdir (kuralları ve soruları aynı kişi yazdı). Kör seti Claude Sonnet yalnızca kesit başlıklarını görerek
yazdı ve etiketledi; ilk koşudan sonra kurallar ona göre değiştirilmedi.

## Kataloğu nasıl damıttık?

Önce sık yaşanan 12 mutfak sorununu (tuz, acı, lapa pilav, yapışan makarna, kabarmayan/çöken kek, yanık, kesilen yoğurt, sulu
yemek, soyulmayan yumurta, kızartmada yağ) listeledik ve her biri için YouTube'da Türkçe arama yaptık. Gömme izni olmayan videoları
eledik (oEmbed ile tek tek kontrol; Ödev 8'de kullandığımız MasterChef kanalı gömmeyi kapattığı için bu sürümde hiç kullanılmadı).
34 aday video için Türkçe altyazıyı `yt-dlp` ile zaman damgalı indirmeyi denedik; 26'sı indi (çoğu YouTube otomatik altyazısı, 1'i kanalın kendi altyazısı).
Her videoda çözümün anlatıldığı cümleleri altyazıdan bulup başlangıç/bitişi cümle sınırına denk getirdik (10–60 sn kuralı testle
korunuyor). Yapay zekâyla üretilmiş görünen, uzun hikâye anlatan kanalları bilerek dışarıda bıraktık. 21 kesitin aralığı altyazı metni üzerinden
kontrol edildi (videolar tek tek baştan sona izlenmedi); 2'si (`TUZ_02`, `PLV_01`) ilk kesimde cümle ortasından başladığı için düzeltildi.
`transcript` alanı altyazıdan aralığa göre otomatik kesildi (noktalama yok). Kaynak kanallar ve aralıklar: [`SPEC.md`](SPEC.md) §2.

## Regresyon: her commit öncesi yeşil test

Repoda bir **pre-commit kancası** var: [`hooks/pre-commit`](hooks/pre-commit) her `git commit`'ten önce `node --test` çalıştırır;
bir test kırmızıysa commit iptal edilir. Kurulum (repo kökünde bir kez): `git config core.hooksPath odev/251478056-mutfak-kurtarma/hooks`.
Kancanın kurulduğu commit'ten sonraki bütün commit'lerin mesajlarından önce testler çalıştı (21/21).

**TDD sırası (`git log`):** önce `test(kırmızı)` commit'i (katalog dışı `clip_id` → fallback; boş girdi modele gitmez; üretim yasağı:
cevapta katalog dışı alan yok) — bu commit'te test takımı bilerek kırmızıdır (`createRouter` henüz yok). Sonraki `feat(router)` commit'i
üç testi yeşile çevirir.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `catalog.json` | 21 kesit + fallback: `clip_id`, `source_url`, `start_s`, `end_s`, `title`, `transcript`, `tags`, `channel` |
| `src/router.mjs` | Yönlendirici (tarayıcı, Node, Vercel'de aynı kod) |
| `src/providers/gemini.mjs` | Gemini seçici: JSON şeması + `clip_id` enum, token/maliyet sayacı |
| `src/providers/claude_cli.mjs` | Karşılaştırma için ikinci model (yerel `claude` CLI) |
| `api/route.js` | Vercel sunucu fonksiyonu (anahtar burada) |
| `index.html`, `src/app.mjs` | Arayüz (YouTube IFrame API) |
| `tests/tdd.test.mjs`, `tests/router.test.mjs` | 21 birim testi |
| `tests/golden_eval.json`, `tests/blind_eval.json` | 36 + 25 soru |
| `eval/run_eval.mjs`, `eval_report.md` | Tek komutluk eval ve rapor |

## Test dosyalarında yapılan değişiklikler

Ödev 8'den gelen MasterChef'e özgü testler ve eval setleri (`router.test.mjs`, `golden_eval.json`, `holdout_eval.json`, `stress_eval.json`)
yeni katalogla geçersiz olduğu için **silindi** ve yeniden yazıldı. Bu ödev boyunca hiçbir test, kodu yeşile çıkarmak için gevşetilmedi;
`blind_eval.json` Sonnet'in yazdığı haliyle, değiştirilmeden duruyor.

## AI Ajan Beyanı

1. **Ajanı nerede kullandım:** Claude Code (Claude Opus) ile çalıştım. Video arama, altyazı indirme, aralık seçme, yönlendirici, testler, eval koşucusu, arayüz,
   Vercel/GitHub Pages yayını ve bu README'nin ilk taslağı ajanla yapıldı. Konuyu ve yönü ben belirledim: Ödev 8'in arayüzünü ve kesitlerini
   beğenmedim ("çok karmaşık, kesitler uzun ve alakasız"); bu yüzden v2'de arayüz tek video + tek satıra indi ve kaynak "jüri tepkisi"nden
   "sorunu kurtaran şef anlatımı"na döndü.
2. **"Bitti" dendi ama bitmemişti — Ödev 8:** ajan Ödev 8'i teslim ettikten sonra "Pilavım tuzsuz olmuş" diye sitede kendim denedim; sistem
   5 saniyelik alakasız bir "Bu ne abi?" klibi oynattı. Testler ve eval %100 yeşildi, ama katalog insanların gerçekten sorduğu hataları
   kapsamıyordu. Bunu ancak canlı siteyi kendim kullanınca fark ettim.
3. **"Canlıda çalışıyor" dendi ama doğrulanamadı:** ajan Vercel'e yükleme yaptı ve adres döndü; `curl` ile kontrol edince `*.vercel.app`'in
   bizim ağdan TLS hatası verdiğini gördük. Bu yüzden canlı link olarak GitHub Pages da eklendi.
4. **Gecikme:** ilk Gemini ölçümünde LLM'e giden soruların hepsi zaman aşımına düştü; `node eval/run_eval.mjs --model gemini` çıktısındaki
   `zaman_asimi` satırlarından fark ettik, "düşünme" ayarı `minimal` yapılınca 23/25'e çıktı. İlk koşu da raporda olduğu gibi duruyor.
5. **Ezber riski:** altın setin %100'üne güvenmedim; kuralları görmemiş başka bir modele (Sonnet) kör set yazdırıp `npm run eval` ile ölçtüm
   (yalnızca kural: 21/25).
