# 🔪 mutfak-kesit — Üretme, Seç! (YZM301 Ödev 9)

**Öğrenci:** 241478064 (bireysel) · **Canlı:** https://serkanubayy.github.io/repli-qa/odev/241478064-mutfak-kesit/

Bir mutfak tekniği sorarsınız ("Havucu julienne nasıl doğrarım?"). Sistem tarif **yazmaz**: 20 kesitlik damıtılmış kataloğundan sorunuza karşılık gelen YouTube videosunun **tam o 30–45 saniyesini** oynatır.
Soru anında hiçbir metin, ses ya da video üretilmez. Oynatılan her şey `catalog.json` içindeki bir kayıttır.

## Kurulum (3 komut, Node 22+)
```bash
npm test              # 10 birim testi (TDD + regresyon)
npm run serve         # http://localhost:8080 → arayüz
npm run eval          # altın set → eval_report.md (LLM için .env.example'a bakın)
```
Bağımlılık yok, yalnızca Node standart kütüphanesi kullanılıyor. Klip damıtma araçları (`tools/`) Python ve `yt-dlp` ister, ama yalnızca çevrimdışı çalışır.

## Nasıl çalışır (JEV System One)
1. **Ön katman (< 1 ms, LLM yok):** Boş, çok uzun, prompt injection ya da alan dışı girdi → fallback kartı. Etiket eşleşmesinde net bir kazanan varsa → o kesit. Türkçe karaktersiz yazım, tek harf hata ve ünsüz yumuşaması (sarımsak → sarımsağı) tolere edilir.
2. **LLM seçici:** Yalnızca ön katman kararsız kalırsa çalışır. İsteme sadece soru ve `clip_id | başlık | etiketler` listesi gider. `response_format` JSON şemasıdır ve `clip_id` bir `enum` ile kısıtlıdır, yani model listeden seçmekten başka bir şey yapamaz.
3. **Güvenli fallback:** Zaman aşımı, API hatası ya da katalog dışı bir ID gelirse önceden yazılmış fallback kartı oynar.

Canlı sürüm GitHub Pages'te statik olarak yayında. API anahtarı istemciye konamayacağı için orada **yalnız 1. aşama** çalışıyor; bu arayüzde de yazıyor. LLM aşaması yerelde (LM Studio, `qwen3-1.7b`) ölçüldü.

## Sonuçlar (`eval_report.md`)
| | Yalnız anahtar kelime (canlı) | JEV System One (+ qwen3-1.7b) |
|---|---:|---:|
| Top-1 (32 soru) | %87.5 | **%90.6** |
| Geçersiz `clip_id` | %0 | %0 |
| Saldırı / alan dışı → fallback | %100 | %100 |
| p95 gecikme | 0.4 ms | 1017 ms |
| LLM çağrısı | 0/32 | 6/32 |
| Maliyet / sorgu (OpenRouter fiyatlarıyla) | 0 $ | ~0,00001–0,00003 $ |

## Katalog nasıl damıtıldı
Önce 22 mutfak tekniği niyeti tanımlandı (`tools/intents.json`). Her niyet için `tools/distill.py`, `yt-dlp` ile YouTube'da arama yaptı. Gömmeye izin veren ve İngilizce altyazısı (elle yazılmış ya da otomatik) olan ilk 6 videonun **yalnızca altyazısını** indirdi; video indirilmedi.
Altyazıda niyetin çapa kelimelerinin (ör. `julienne`, `matchstick`) en yoğun geçtiği 15–45 sn'lik pencere aday aralık oldu. Her niyetin en iyi 2–3 adayı `tools/candidates.json`'a yazıldı.
**20 kesitin 20'sinin transkripti elle okundu.** 3 niyette (soğan, yumurta haşlama, poşe yumurta) skoru daha düşük ama daha odaklı olan ikinci aday seçildi. 2 niyet (hamur yoğurma, yağ sıcaklığı) YouTube'un hız sınırı (HTTP 429) yüzünden damıtılamadı ve kataloğa alınmadı. Türkçe başlık ve etiketler elle yazıldı.
20 videonun gömülebilirliği YouTube oEmbed ile doğrulandı. Videolar indirilmiyor ve yeniden yüklenmiyor; gömme oynatıcısı `start` / `end` parametreleriyle kullanılıyor ve her kesitin orijinal linki katalogda duruyor.

## Test ve regresyon yöntemi
- **TDD sırası (`git log`):** Zorunlu 3 davranış (katalog dışı ID → fallback, boş girdi LLM'e gitmeden fallback, üretim yasağı) önce `test(red):` commit'iyle kırmızı olarak girdi, sonra kodu içeren commit ile yeşile döndü. Aynı döngü Türkçe ünsüz yumuşaması için tekrarlandı.
- **Her commit öncesi yeşil takım:** `tools/hooks/commit-msg` kancası (`git config core.hooksPath odev/241478064-mutfak-kesit/tools/hooks`) her commit'te `npm test`'i koşar. Takım kırmızıysa commit'i engeller. Tek istisna, mesajı `test(red):` ile başlayan TDD kırmızı adımıdır.
- Kanca ilk kurulduğunda gerçekten işe yaradı: router commit'ini engelledi, çünkü test komutu (`node --test tests/`) Windows'ta klasör argümanını yanlış yorumluyordu. Komut `npm test` olarak düzeltildi.
- **Altın set:** `tests/golden_eval.json`, 32 soru: 16 normal, 6 sınır, 6 saldırı veya alan dışı, 4 farklı yazım (argo, karaktersiz, büyük harf).

## Demo Video
- Demo video (70 sn): [demo.mp4](https://github.com/serkanubayy/repli-qa/blob/odev9/241478064-mutfak-kesit/odev/241478064-mutfak-kesit/demo.mp4). Sırasıyla canlı link, bekleme döngüsü, normal soru (julienne), sınır soru (Türkçe karaktersiz soğan), prompt injection (→ fallback) ve `eval_report.md` görünüyor. Gerçek Chrome ekranından 20 fps kaydedildi. Soğan kesitinden önceki reklamı YouTube kendisi ekliyor; uygulama araya bir şey koymuyor.

## AI Ajan Beyanı
- **Kullanılan araç:** Claude Code. Katalog damıtma betiği, karar motoru, testler, eval koşucusu, arayüz ve dokümanlar ajanla yazıldı.
- **"Bitti" denip aslında bitmemiş durumlar (ajanın kendi oturumunda yakalananlar):**
  1. İlk `test(red)` commit'i "kırmızı" görünüyordu, ama yanlış sebeple: test komutu Windows'ta klasörü modül sanıyordu ve testler hiç koşmuyordu. Bir sonraki commit'te kanca takımı kırmızı bulup engelleyince fark edildi; `npm test` çalıştırılınca gerçek durum görüldü.
  2. Damıtma betiği 2 niyet için "aday yok" (`None`) dedi. Gerçekte video vardı, ama YouTube HTTP 429 döndürüyordu ve betik hatayı sessizce yutuyordu. Tek video için yazılan hata ayıklama betiğiyle (`HTTP Error 429`) fark edildi.
  3. Eval koşucusu, dosya yolu argümanıyla çağrılınca `ERR_INVALID_URL_SCHEME` ile çöktü. `node src/run_eval.mjs <yol>` komutuyla görüldü ve düzeltildi.
- **Test dosyalarındaki değişiklikler:** Testler yalnızca eklendi. Hiçbir test, kodu geçirmek için gevşetilmedi.
- _Öğrencinin kendi notu:_ Ajan 1.5B modeli tarayıcıda denedi, bellek yetmedi. Ben de canlıda LLM'siz kalmasını ve bunun sayfada açıkça yazmasını kabul ettim.
