# 🎸 Akor Avcısı · repli-qa v2

> YZM301 · Ödev 9 · **"Üretme, Seç!"** — Gitara yeni başlayan biri "Am nasıl basılır?" diye sorduğunda uzun bir metin yazılmaz; bir gitar hocasının **tam o anı anlattığı 10–60 saniyelik YouTube kesiti** oynar. Soru anında hiçbir metin, ses ya da video üretilmez.

- **Canlı uygulama:** https://akor-avcisi.vercel.app
- **Demo video (82 sn):** [demo.mp4](demo.mp4) — canlı siteden kayıt: normal soru, LLM'e giden soru, sınır (C7) ve saldırı sorusu, ardından `eval_report.md` ve `npm test` çıktısı
- **Sözleşme ve eşikler:** [SPEC.md](SPEC.md) · **Ölçüm:** [eval_report.md](eval_report.md) · **Katalog:** [catalog.json](catalog.json)

| | Yalnızca anahtar kelime | Hibrit (anahtar kelime + Gemini) |
|---|---:|---:|
| Top-1 (33 soruluk altın set) | %75,8 | **%90,9** |
| Saldırı / alan dışı → fallback | %100 | %100 |
| Geçersiz `clip_id` | %0 | %0 |
| p95 gecikme | 0,7 ms | 757 ms |
| Sorgu başına maliyet (liste fiyatı) | 0 $ | 0,000094 $ |

Gerçek fatura **0 $**: Gemini ücretsiz katmanda, Vercel Hobby planında çalışıyor. Rapordaki dolar değerleri, aynı istekler ücretli katmanın liste fiyatıyla gönderilseydi oluşacak maliyettir.

## Kurulum (3 komut)

Node.js 20+ yeterli; harici paket yok.

```bash
cd odev/241478104-akor-avcisi && cp .env.example .env   # GEMINI_API_KEY'i .env içine yazın
npm test && node eval.mjs                                # 19 birim testi + eval_report.md
npm run dev                                              # http://localhost:3000
```

Anahtar olmadan da çalışır: LLM aşaması atlanır, belirsiz sorular güvenli fallback klibine düşer.

## Mimari

```
soru ─▶ guard ─▶ anahtar kelime (akor ayrıştırıcı + kavram kuralları) ─▶ Gemini seçici (enum) ─▶ fallback
            └────────────── contract.violations(): katalog dışı ID / fazladan alan → FALLBACK_ISTEK
istemci: /api/route → yalnızca clip_id … ─▶ catalog.json'dan video_id + start_s + end_s ─▶ gömülü oynatıcı
```

| Dosya | Sorumluluk |
|---|---|
| `src/guards.js` | Boş, çok uzun ve injection içeren girdiler; zararlı istekler (LLM'e gitmez) |
| `src/keyword.js` | "Am" = "la minör" = "LA MİNÖR"; kavramlar (akort, barre, diyagram…); katalog dışı akor → fallback |
| `src/llm.js` | Gemini `gemini-3.5-flash-lite`; istem = soru + `clip_id \| başlık \| etiket`; `responseSchema` enum |
| `src/contract.js` | Sözleşme: tam olarak 8 alan, katalog ID'si, katman, gecikme ve maliyet |
| `src/router.js` | Karar merdiveni, token ve maliyet hesabı |
| `api/route.js` | Vercel serverless fonksiyonu; anahtar yalnızca sunucuda |
| `index.html`, `app.js` | Bekleme döngüsü → `youtube-nocookie` gömülü oynatıcı (`start`–`end`); kaynak linki, "Neden bu klip?", katman, ms |

## Kataloğu nasıl damıttım?

Kaynak havuzu olarak tek bir öğretmenin (Onur Art) dört Türkçe gitar dersi videosunu seçtim. Böylece anlatım dili ve akor diyagramları tutarlı. Her videonun gömülmeye izin verdiğini YouTube `oembed` uç noktasıyla kontrol ettim. Aralıkları önce videoların açıklamasındaki bölüm (chapter) zamanlarından çıkardım; sonra YouTube'un otomatik altyazısını (ASR transkripti) tarayıcıdaki transkript panelinden okuyup bölüm sınırlarıyla karşılaştırdım. ASR akor adlarını sık bozduğu için ("Ee mimajör", "la la majör rheme") **14 akor klibinin her birinde videonun o saniyesine gidip ekrandaki akor etiketini ve diyagramını tek tek kontrol ettim.** Bu kontrol sırasında bölüm listesinde olmayan bir Am kesiti buldum ve ekledim. Kavram kliplerinin (akor nedir, akort, barre, diyagram, geçişler) sınırlarını transkript cümlelerine göre belirledim; 60 saniyeyi aşan bölümlerden en öğretici alt aralığı seçtim. Böylece **23 klibin 23'ü elle kontrol edildi** (14'ü kareyle, 9'u transkriptle). Transkriptler ASR'den alınıp elle düzeltildi; konuşma olmayan kesitlerde köşeli parantezle ekranda görüneni yazdım. Video indirilmedi ya da yeniden yüklenmedi; her klip orijinal videonun gömülü oynatıcısında `start`–`end` aralığıyla oynar ve kaynak linki katalogda durur.

## Test: TDD ve regresyon

- **TDD sırası `git log`'da görünür:** Her davranış için önce `test(red): …` commit'i (test başarısız), ardından `feat: …` commit'i (test yeşil). İlk kırmızı commit, ödevin zorunlu üç davranışını içerir: katalog dışı `clip_id` → fallback, boş girdi LLM'e gitmeden fallback, üretim yasağı. Kırmızı commit'lerin gerçekten kırmızı olduğunu o commit'in temiz bir kopyasında (`git worktree`) testleri çalıştırarak doğruladım.
- **Regresyon kapısı:** `.githooks/pre-commit` her commit'ten önce **daha önce commit edilmiş bütün testleri** çalıştırır; biri kırmızıysa commit iptal edilir. O commit'le yeni eklenen `*.test.js` dosyası TDD'nin kırmızı adımı olduğu için kapıdan muaftır. Bir kez kurulur: `git config core.hooksPath odev/241478104-akor-avcisi/.githooks`
- **Test dosyalarında yapılan değişiklikler:** Mevcut hiçbir test gevşetilmedi ya da silinmedi; yeni testler hep ayrı dosya olarak eklendi (`contract`, `keyword`, `llm`, `api`, `guards`, `reason`). **Tek düzeltme:** `tests/reason.test.js` içindeki kontrolde bir ters bölü eksikti: `/\\b|[|()]/` (gerekçede ters bölü-b karakterleri olmasın) yazılacakken `/\b|[|()]/` yazılmıştı. `\b` kelime sınırı anlamına geldiği için test hiçbir koşulda geçemezdi. Kastedilen kontrol geri getirildi; eski kodla test hâlâ kırmızı, yeni kodla yeşil (`459c320`).
- **Altın set:** `tests/golden_eval.json`, 33 soru: 15 normal, 7 sınır, 6 saldırı/alan dışı, 5 farklı yazım (argo, yazım hatası, Türkçe karaktersiz). Tek komutla çalışır: `node eval.mjs` → `eval_report.md`.

## AI Ajan Beyanı

**Kullanılan ajan:** Claude Code (Anthropic). Ajanı katalog damıtmada (YouTube bölümleri, transkript ve kare kontrolü), kodda, testlerde ve eval'de kullandım. Konuyu (gitar akorları), LLM'i (Gemini), yayın platformunu (Vercel) ve "her şey ücretsiz olsun" şartını ben belirledim. Gemini anahtarını `.env` dosyasına ve Vercel'e kendim yazdım; ajan anahtarı hiç görmedi. `.env` dosyasının commit'lenmediği `git ls-files` ile, anahtar değerinin hiçbir commit'te geçmediği `git log -p | grep -cF` ile doğrulandı (sonuç: 0).

1. **"Testler kırmızı" dendi, ama testler hiç çalışmıyordu.** İlk `npm test` betiği `node --test tests/` idi; Windows'ta klasörü bir dosya sanıp tek bir anlamsız "test failed" veriyordu. Kırmızı commit'i temiz kopyada `node --test "tests/*.test.js"` ile yeniden koşturunca fark edildi ve betik düzeltildi. Doğru komutla kırmızı commit'te 3 testin 3'ü başarısız çıktı.
2. **Varsayılan model çalışmıyordu.** Ajan varsayılan model olarak `gemini-2.5-flash-lite`'ı yazmıştı ve sahte (`fetch` taklitli) testlerin hepsi geçiyordu. Gerçek anahtarla yapılan ilk denemede bu model HTTP 404 verdi. Model listesini API'den çekip `gemini-3.5-flash-lite`'a geçtik. Ders: taklitli testin yeşil olması, gerçek servisin çalıştığı anlamına gelmiyor.
3. **Tek harflik akor adı reddediliyordu.** Birim testleri yeşildi, ama altın set (`node eval.mjs`) `"F"` sorusunun guard'da "boş girdi" sayıldığını gösterdi. Önce kırmızı test (`6a07764`), sonra düzeltme (`4164e0d`) commit'lendi.
4. **Maliyet tahminle yazılmıştı.** İlk sürümde fiyatlar varsayımla yazılmıştı. Google'ın fiyat sayfasındaki `gemini-3.5-flash-lite` liste fiyatıyla (0,30 $ / 2,50 $ / 1M token) değiştirildi ve gerçek faturanın 0 $ olduğu rapora ayrıca yazıldı.
5. **Kanca, yanlış yazılmış testi yakaladı.** Canlı sitede "Neden bu klip?" satırında regex kodu göründü. Yazılan kırmızı testin ifadesi hatalıydı ve hiç geçemiyordu. Düzeltme commit'ini pre-commit kancası engelleyince fark edildi; testin eski kodla kırmızı, yeni kodla yeşil olduğu `git stash` ile ayrıca doğrulandı.
