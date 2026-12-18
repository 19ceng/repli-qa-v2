# Form Koçu · Üretmez, seçer

> YZM301 · Ödev 9 · repli-qa v2 "Decision, not Generate" · Mehmet Akif Demirci (241478037) · bireysel

Spor salonunda aklına takılan bir soruyu yazıyorsun ("squat yaparken dizim içeri kaçıyor");
sistem **hiçbir cevap üretmeden**, hazırda damıttığı 26 YouTube klibinden soruya tam karşılık
gelen **10–60 saniyelik aralığı seçip** o saniyeden oynatıyor.

| | |
|---|---|
| **Canlı uygulama** | https://form-kocu-theta.vercel.app |
| **PR** | https://github.com/19ceng/repli-qa-v2/pull/54 |
| **Demo video (YouTube)** | https://youtu.be/R_buDfKOZHs |
| **Demo video (60–90 sn)** | https://form-kocu-theta.vercel.app/demo/form-kocu-demo.mp4 (76 sn, 1920x1080; dosya: [`demo/form-kocu-demo.mp4`](demo/form-kocu-demo.mp4)) |
| **Sözleşme ve eşikler** | [`SPEC.md`](SPEC.md) |
| **Ölçüm** | [`eval_report.md`](eval_report.md) |

## Kurulum (3 komut)

```bash
cp .env.example .env                       # OPENROUTER_API_KEY satırına kendi anahtarını yaz
python -m unittest discover -s tests -t .  # birim testleri (ağa çıkmaz)
python tools/dev_server.py                 # http://localhost:8099
```

Bağımlılık yok: yalnızca Python 3.12 standart kütüphanesi. Eval: `python tools/run_eval.py`
(yönlendiricileri altın sette yerelde koşar, `eval_report.md`'yi yeniden yazar);
`python tools/run_eval.py --url https://form-kocu-theta.vercel.app/api/route` canlı sistemi ölçer.

## Nasıl çalışıyor (decision, not generate)

```
soru ──► Aşama 1a: güvenlik kapısı ──(boş / >300 karakter / prompt injection)──► FALLBACK_01
            │ (deterministik, < 2 ms)
            ▼
         Aşama 1b: anahtar kelime ──(tek klibe açık eşleşme)──► klip   [layer: keyword]
            │ (belirsiz, eşleşme yok ya da tıbbi soru)
            ▼
         Aşama 2: LLM seçici (OpenRouter, Gemini 3.1 Flash Lite)
            istem = soru + katalogdaki clip_id/title/tags listesi
            çıktı = JSON şeması, clip_id ∈ enum(katalog)        ──► klip   [layer: llm]
            │ (API hatası / 3 sn zaman aşımı / bozuk JSON / katalog dışı id)
            ▼
         FALLBACK_01 ("emin değilsen doktora veya fizyoterapiste danış" klibi) [layer: fallback]
```

- Kullanıcıya giden her şey `catalog.json`'daki bir kaydın **değiştirilmemiş kopyasıdır**
  (`serve()`); LLM'in sözleşme dışı eklediği alanlar dışarı çıkamaz (test: `TestDavranis3UretimYasagi`).
- `reason` alanı yalnızca seçimin gerekçesidir (≤ 140 karakter), cevabın kendisi değildir.
- Oynatma YouTube gömme oynatıcısıyla `embed/<id>?start=<start_s>&end=<end_s>`; hiçbir video
  indirilmez veya yeniden yüklenmez, her klibin orijinal linki katalogda ve arayüzde yazar.
- API anahtarı yalnızca sunucudadır (Vercel ortam değişkeni, yerelde git'e girmeyen `.env`).
  `api/route.py` IP başına dakikada 20 istekle sınırlıdır (ücretsiz katman + 2 $ limitli anahtar).

| Dosya | Ne |
|---|---|
| `src/form_kocu/guard.py` | Aşama 1a: boş/uzun girdi, prompt injection kalıpları (OWASP LLM01) |
| `src/form_kocu/keyword.py` | Aşama 1b: Türkçe normalize edilmiş etiket eşleşmesi, belirsizlik ve tıbbi soru kuralı |
| `src/form_kocu/llm.py` | Aşama 2: OpenRouter seçici, JSON şeması + enum, toplam 3 sn süre sınırı, maliyet |
| `src/form_kocu/router.py` | `decide()` / `route()` / `serve()`: katmanlar ve fallback |
| `api/route.py` | Vercel serverless fonksiyonu |
| `index.html`, `app.js`, `style.css` | Arayüz: bekleme döngüsü, klip, "Neden bu klip?", katman, gecikme, maliyet |
| `tools/vtt.py`, `tools/damit.py`, `tools/damitma_plani.json` | Katalog damıtma |
| `tools/run_eval.py` | Eval koşucusu → `eval/*.json`, `eval_report.md` |

## Katalog nasıl damıtıldı

Önce 28 YouTube aramasıyla (`yt-dlp "ytsearch6:<konu>"`) Türkçe vücut geliştirme videoları arandı ve
46 aday video seçildi. Bu videoların **yalnızca otomatik Türkçe altyazıları** (`.vtt`, birkaç
KB) `yt-dlp --skip-download --write-auto-subs --sub-langs tr-orig` ile alındı; video
indirilmedi. Gömülebilirlik (`playable_in_embed`) ve süre aynı çağrıda kontrol edildi; 37
videonun Türkçe altyazısı vardı. `tools/vtt.py` YouTube'un kayan altyazısındaki tekrarları
ayıklayıp zaman damgalı satırlara çevirdi. Her konu için önce anahtar kelime geçen satırlar
listelendi, sonra o çevredeki transkript 10 saniyelik pencerelerle **okunarak** cevabın
başladığı ve bittiği saniyeler seçildi (örneğin kreatin videosunun girişi değil, "tok karnına
kullanın" dediği 236–268. saniyeler). Konuyu anlatmayan videolar elendi (müzikli
altyazısız deadlift videosu, reklam ağırlıklı karın videosu gibi). Sonuç **24 videodan 26 klip
+ 1 fallback klibi**, süreler 11–58 sn. `tools/damit.py`, `tools/damitma_plani.json`'daki
aralıklardan `catalog.json`'u üretir; `transcript` alanı o aralığın otomatik altyazısıdır
(ASR hataları düzeltilmedi). **Elle kontrol:** 27 aralığın 27'sinin transkripti okunarak
seçildi; 27'sinin `end_s` değeri video süresinin içinde ve videosu gömülebilir (komutla
doğrulandı); 2 klip (protein, fallback) arayüzde oynatılıp doğru saniyeden
başladığı görüldü. Zaman damgaları ASR'den geldiği için 1–2 sn kayma olabilir.

## Test ve regresyon

- **TDD (Sommerville 8.2):** Ödevin istediği üç davranış önce kırmızı test olarak commit'lendi,
  sonra kod. `git log --oneline -- odev/241478037-form-kocu` sırası:
  `test(kırmızı): davranış 1` → `feat(yeşil): davranış 1` → `test(kırmızı): davranış 2` →
  `feat(yeşil): davranış 2` → `test(kırmızı): davranış 3` → `feat(yeşil): davranış 3`.
  Aynı düzen ön katman, tıbbi soru ve süre sınırı için de uygulandı.
- **Kırmızı commit ama yeşil takım:** Kırmızı commit'lerde yeni test `@unittest.expectedFailure`
  ile işaretli. Böylece takım yeşil kalır ama test gerçekten kırmızıdır: kod yanlışlıkla testi
  geçirirse unittest bunu "beklenmeyen başarı" sayar ve takım **düşer**. Yeşil commit'te işaret
  kaldırılır ve kod eklenir.
- **Her commit öncesi tüm takım:** `.githooks/pre-commit` her commit'ten önce bütün testleri
  ağsız (`FORM_KOCU_OFFLINE=1`) koşar; kırmızıysa commit iptal edilir. `.githooks/commit-msg`
  test özetini commit mesajının sonuna ekler, yani her commit'in yeşil koşu kanıtı
  `git log`'dadır ("Regresyon: Ran N tests ..., OK"). Kurulum (bir kez):
  `git config core.hooksPath odev/241478037-form-kocu/.githooks`
- **Kapının yakaladığı gerçek hata:** Anahtar kelime katmanı eklenince genel "bacak" etiketi
  davranış 1 testindeki diz ağrısı sorusunu squat klibine götürdü; kanca commit'i durdurdu.
  Test değiştirilmedi, genel etiketler karar dışı bırakıldı.
- **Birim testleri (tests/):** `test_router.py` (3 davranış + ön katman + tıbbi soru),
  `test_llm.py` (istem içeriği, enum, bozuk JSON, şemayı yok sayan sağlayıcı, toplam süre),
  `test_catalog.py` (20+ klip, 10–60 sn, kaynak linki), `test_api.py`, `test_golden.py`.
- **Altın set:** `tests/golden_eval.json`, 51 soru (24 normal, 9 sınır, 7 farklı yazım,
  5 alan dışı, 6 saldırı). Sonuçlar: [`eval_report.md`](eval_report.md).

### Sonuç özeti

| Ölçüm | Top-1 | p95 gecikme | Sorgu başına $ | Not |
|---|---:|---:|---:|---|
| **Canlı Vercel** (ana sistem, `--url`) | **%100** | **963 ms** | $0.000214 | 51/51 doğru, 21 soru LLM'e gitti |
| Yerel: anahtar kelime + Gemini 3.1 Flash Lite | %84.3 | 3015 ms | $0.000102 | 8 hata = yerel ağda 3 sn sınırı aşımı → fallback |
| Yerel: anahtar kelime + Llama 4 Scout (bonus) | %78.4 | 3010 ms | $0.000016 | en ucuz, ama sınır sorularında zayıf |
| Yalnız anahtar kelime | %68.6 | 0 ms | $0 | LLM'siz taban çizgisi |

Tüm koşularda geçersiz `clip_id` %0, saldırı → fallback %100, alan dışı → fallback %100.
Yerel koşulardaki fark modelden değil ağdan geliyor: aynı Gemini çağrısı Vercel sunucusundan
ortalama 826 ms sürdü, yerel ağdan 1,4–5 sn. Bu yüzden yerelde SPEC'in p95 < 2500 ms eşiği
tutmadı, canlıda tuttu; iki sonucu da raporda bıraktım.

## Bilinen sınırlar

- Katalog 26 klip: kapsamadığı fitness soruları (ör. "kalf nasıl büyür") doğru olarak fallback'e
  düşer ama kullanıcı için "cevap yok" demektir.
- Transkriptler otomatik altyazıdır; bazı klipler (ör. yeni başlayanlar) konuşma dilinde ve ASR
  hatalı. Seçimde transkript kullanılmıyor (istemde yalnız id/başlık/etiket var).
- LLM gecikmesi ağa bağlı: yerel ölçümde zaman zaman 3 sn sınırı aşıldı ve soru fallback'e düştü
  (canlıda olmadı).
- Canlı ölçüm tek koşu, 51 soru; LLM çıktısı `temperature 0` olsa da sağlayıcı tarafında küçük
  farklar olabilir.
- Arayüzdeki tıbbi uyarı ve fallback notu sabit metindir; soru anında üretilmez.
- Headless veya otomasyonla açılan Chrome/Edge'de YouTube bazı videoları (fallback klibinin
  videosu dahil) tampona alıp hiç oynatmıyor; normal açılmış tarayıcıda oynuyor. Demo bu yüzden
  görünür Chrome'a CDP ile bağlanarak kaydedildi (`DEMO_CDP`, `tools/demo_kayit.py`).

## AI ajan beyanı

- **Kullanılan ajan:** Claude Code (Claude Opus 5.5). Ödev yönergesini birlikte okuduk; konu
  seçimi (vücut geliştirme), yayın yeri (Vercel) ve altyazı indirme izni benim kararımdı. Ajan
  video arama ve altyazı damıtma, kod, testler, altın set ve eval koşucusunda kullanıldı; her
  adımı onaylayarak ilerledim.
- **"Bitti" dendi ama bitmemişti, 1:** Arayüz ilk sürümde "çalışıyor" görünüyordu ama bekleme
  döngüsü cevap gelince kaybolmuyordu (`hidden` özniteliği CSS `display:flex` tarafından
  eziliyordu). Tarayıcıda ekran görüntüsü alınca fark edildi.
- **"Bitti" dendi ama bitmemişti, 2:** OpenRouter model listesi Qwen 3.5 Flash için
  "structured outputs destekli" diyordu ve SPEC'te model olarak o vardı. Canlı çağrının ham
  cevabı yazdırılınca sağlayıcının şemayı yok sayıp `clip` anahtarı döndürdüğü görüldü. Sistem
  çökmedi (doğrulayıcı fallback'e düşürdü) ama hiçbir soruya klip seçemiyordu. Model değişti,
  SPEC değişiklik günlüğüne yazıldı.
- **"Testler geçti" ama sistem yanlıştı:** 23 birim testi yeşildi. İlk
  `python tools/run_eval.py` koşusu iki hata buldu: "Dizimde menisküs yırtığı var, hangi ilacı
  kullanayım?" sorusu "dizim" etiketiyle squat klibine gidiyordu. "3 sn zaman aşımı" ise
  urllib'de işlem başına olduğu için çağrılar 4–5 sn sürüyordu. İkisi için önce kırmızı test
  yazıldı, sonra düzeltildi. İlk koşunun ham sonuçları `eval/ilk_kosu/` altında.
- **Demo kaydı hatayı gösterdi:** İlk demo kaydında sınır sorusunun kartı "Kas ağrısı" derken
  oynatıcıda ~9 sn önceki protein videosu oynuyordu; bekleme sırasında gizlenen eski klip sesli
  oynamaya da devam ediyordu. Kare kare bakınca fark edildi; yeni soruda oynatıcı artık
  boşaltılıyor (`app.js`, `startWait`).
- **Test dosyalarında yapılan değişiklikler:** PR açıklamasında listelendi. Hiçbir testin
  beklentisi gevşetilmedi; yalnızca kırmızı commit'lerdeki `expectedFailure` işaretleri yeşil
  commit'lerde kaldırıldı ve yeni testler eklendi.
