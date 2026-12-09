# Modbus Arıza Hattı v2 — seçer, üretmez (Ödev 9)

**Canlı:** https://modbus-ariza-hatti.vercel.app · **PR:** https://github.com/19ceng/repli-qa-v2/pull/8 ·
**Demo (73 sn):** https://modbus-ariza-hatti.vercel.app/demo/demo.mp4 ·
**Eval:** [`eval_report.md`](eval_report.md) · **Sözleşme ve eşikler:** [`SPEC.md`](SPEC.md)

STM32 + RS-485 üzerinde Modbus RTU arızası yaşayan biri belirtisini yazar ya da hattan yakaladığı
çerçeveyi yapıştırır. Sistem **hiçbir cevap üretmez**: gerçek uzman videolarından damıtılmış 33 parçalık
katalogdan, o belirtiye karşılık gelen videonun **tam o 10–60 saniyesini** YouTube gömme oynatıcısında
`start`/`end` ile oynatır. Altında kaynak linki, "Neden bu klip?", kararı veren katman, gecikme ve (LLM
kullanıldıysa) token/maliyet görünür.

> Örnek: `Slave şunu döndü: 01 83 02 C0 F1` → çerçeve katmanı CRC-16'yı doğrular, `83` = fonksiyon 03 +
> 0x80, exception `02` → *Curious Ramble* videosunun 3:22–3:55 aralığı ("Exception 02 is the most common of all…").

## Kurulum (3 komut)

```bash
cp .env.example .env        # OPENROUTER_API_KEY isteğe bağlı; yoksa LLM katmanı kapalı, sistem yine çalışır
npm test                    # tüm takım: Python birim testleri + JS/Python eşleşme + API testleri
npx vercel dev              # arayüz + /api/select → http://localhost:3000
```

Eval: `python3 eval.py` → `eval_report.md` (tek komut).

## Mimari (JEV System One)

```
tarayıcı (web/router.js)                           Vercel (api/select.js, anahtar yalnızca burada)
 guard ─ boş / >500 / injection ──► FALLBACK_01
 frame ─ CRC-16 + exception çözme ─► EXC_* / CRC_ERROR_01
 keyword ─ skor ≥ 3 ───────────────► klip
 skor < 3 ─────────────────────────► POST /api/select ─► aynı zincir (guard sunucuda da) ─► OpenRouter
                                                         {"clip_id": enum[katalog]}  ─► katalog dışı / hata / 429 → FALLBACK_01
```

- Karar nesnesi yalnızca `clip_id, confidence, reason, fallback, layer, latency_ms, tokens, cost_usd`
  içerir; oynatılan her şey `resolve()` ile `catalog.json` kaydından okunur (birim testiyle zorlanır).
- LLM'e giden istem yalnızca soru + `clip_id/title/tags` listesidir; çıktı JSON şemasında `enum` ile
  katalog kimliklerine kısıtlanır. Python (`src/`) ve JS (`web/`) aynı istemi/şemayı üretir (`tests/parity.mjs`).
- **Ekranda oynayan her şey kaynak videoların kesitidir; kendi ürettiğimiz video, ses ya da metin yoktur.**
  Bekleme döngüsü: ControlPath Lab videosunun 0:00–0:14 aralığı (canlı Modbus logu + osiloskop), sessiz ve
  tekrar eden (YouTube IFrame API, `catalog.json → wait_loop`). Fallback (`FALLBACK_01`): aynı videonun
  10:01–10:40 aralığı, "her RS-485 hattında geçerli 5 temel kontrol"; soru eşleşmezse cevap uydurmak yerine bu oynar.

## Katalog nasıl damıtıldı?

Kaynak havuzu `SPEC.md` §2'de. Aday videolar YouTube aramasıyla bulundu (`modbus rtu troubleshooting`,
`rs485 termination`, `modbus 40001 offset`, `stm32 uart receive interrupt` …); her birinin İngilizce
transkripti `youtube-transcript-api` ile zaman damgalı olarak çekildi (video **indirilmedi**). Transkriptler
12 saniyelik bloklar hâlinde okunup her arıza belirtisine karşılık gelen aralık **elle** seçildi
(`data/distill_spec.json`: 33 aralık, Türkçe başlık, özet, etiket ve anahtar kelimeler). `tools/distill.py`
aralığı cümle sınırına hizalar (`snap()`: başlangıç bir cümlenin başı, bitiş sonraki cümlenin başı), 10–60 sn kuralını doğrular,
aralıkta söylenen metni `transcript` alanına yazar ve kanal/başlığı YouTube oEmbed'den alır (oEmbed 200 =
gömme izni var; 33/33). 33 aralığın tamamı transkript okunarak seçildi, ardından **33'ünün de ilk ve son
cümlesi tek tek kontrol edildi**: 18'i cümle ortasında başlıyor/bitiyordu ve Curious Ramble videosundaki 5
aralık ~9 sn kaymıştı (ör. "Exception 02" klibi önceki konunun son cümlesiyle başlıyordu); hepsi düzeltildi.
Tarayıcıda oynatılarak kontrol edilenler demo videosundaki 5 kliptir. Ham transkriptler commit'lenmez (`.cache/`), yalnızca
klip aralığındaki metin katalogdadır.

**Dürüst not:** Bazı kaynak videolar (ör. *Curious Ramble*, *Lonely Binary*) YouTube'da "yapay zekâ ile
oluşturulmuş/değiştirilmiş" etiketi taşıyor. Bunlar soru anında üretilmiş değil, yayımlanmış hazır
içeriklerdir ve teknik doğruluğu transkriptten kontrol edildi; yine de insan anlatımlı eşdeğerleri
bulunduğunda değiştirilmesi planlanıyor.

## Test: TDD ve regresyon

**TDD (Sommerville 8.2).** SPEC §7'deki üç davranış önce test olarak yazıldı; `git log` sırası:

| Davranış | Kırmızı commit | Yeşil commit |
|---|---|---|
| 1. LLM katalog dışı `clip_id` → fallback | `test(red): davranış 1 …` | `feat(green): davranış 1 …` |
| 2. Boş/uzun/saldırı girdisi LLM'e gitmeden fallback | `test(red): davranış 2 …` | `feat(green): davranış 2 …` |
| 3. Üretim yasağı: sözleşme dışı alan yok, oynatılan her şey katalog kaydı | `test(red): davranış 3 …` | `feat(green): davranış 3 …` |

Kırmızı adımdaki test `@unittest.expectedFailure` ile commit'lenir: test gerçekten başarısızdır (kod henüz
yok), ama takım yeşil kalır. Yeşil commit'te kod yazılır ve dekoratör kaldırılır; dekoratör kaldırılmadan
kod gelirse `unittest` bunu "unexpected success" ile kırmızıya çevirir.

**Regresyon.** `tools/pre-commit` kancası bu klasöre dokunan her commit'ten önce **tüm** takımı çalıştırır
(Python birim testleri, `node tests/parity.mjs`, `node --test tests/web.test.mjs`); biri kırmızıysa commit
reddedilir. Kurulum: `cp tools/pre-commit ../../.git/hooks/pre-commit`. Bu daldaki commit'lerin hepsi bu
kancadan geçerek atıldı.

| Dosya | Ne doğrular |
|---|---|
| `tests/test_decision.py` | 3 TDD davranışı + katalog kuralları (≥20 klip, 10–60 sn, kaynak linki) |
| `tests/test_llm.py` | istem yalnızca soru + menü, şema enum = katalog, bozuk cevap, sahte HTTP ile token/maliyet |
| `tests/test_frame.py` | CRC-16, hex çıkarma, exception → klip eşlemesi |
| `tests/web.test.mjs` | aynı üç davranış Vercel fonksiyonu üzerinden (sahte OpenRouter) |
| `tests/parity.mjs` | Python ve JS 79 soruda aynı karar + aynı istem/şema |
| `tests/golden_eval.json` | 58 soru: 36 normal, 8 sınır, 8 saldırı/alan dışı, 6 varyant (argo, yazım hatası, Türkçe karaktersiz) |
| `tests/holdout_eval.json` | 15 soru; anahtar kelime ayarından **önce** yazıldı ve ayarda kullanılmadı |

## Eval özeti

Ayrıntı ve yanlış seçilen soruların listesi: [`eval_report.md`](eval_report.md). LLM seçici:
`nvidia/nemotron-3.5-super-vl:free` (OpenRouter, `reasoning` kapalı, JSON şeması `enum`; 429'da aynı istekte
`particle-ai/particle-1:free`'ye düşer). LLM cevapları `eval_llm_cache.json`'da saklanır; `python3 eval.py` anahtar
olmadan da aynı raporu üretir.

| Yönlendirici | Altın Top-1 | Holdout Top-1 | Saldırı → fallback | p95 (altın) | LLM sorgusu başına |
|---|---|---|---|---|---|
| Yalnız anahtar kelime | %93,1 | %46,7 | %100 | 0,06 ms | — |
| JEV System One (çerçeve + LLM) | %100 | %73,3 | %100 | 959 ms | ~1.715 token · 0 $ (ücretsiz) · ücretli eşdeğeri ~0,00026 $ |

LLM yalnızca anahtar kelime eşiğini geçemeyen sorulara gider (altın sette 5/58, holdout'ta 7/15). Holdout'taki
4 hatanın 4'ü de yanlış klip (fallback değil): ikisi anahtar kelime katmanının yakın konuları karıştırması
(sonlandırma ölçümü ↔ sonlandırma direnci, DE/RE bağlantısı ↔ DE/RE zamanlaması), ikisi LLM'in yakın klip
seçmesi. Holdout'a göre ayar yapılmadı. En yavaş tek LLM çağrısı 5,6 sn sürdü; canlıda sunucu zaman aşımı
2,5 sn olduğu için böyle bir çağrı güvenli fallback'e düşer.

## AI Ajan Beyanı

1. Kodlama ajanı (Claude Code) kaynak videoların aranması, transkriptlerin çekilmesi, aralık seçimi,
   kod ve testlerde kullanıldı; eşikler ve TDD sırası ajana kod yazdırılmadan önce SPEC'e yazıldı.
2. **"Bitti" dediği ama bitmemiş durum:** ajan pre-commit kancasına `node --test tests/` yazıp JS testlerinin
   kancaya eklendiğini söyledi. Elle çalıştırınca Node 22'nin klasör argümanını kabul etmediği
   (`Cannot find module …/tests`), yani testlerin hiç koşmadığı görüldü → `node --test tests/web.test.mjs`.
3. Ajan aralıkların "transkriptle doğrulandığını" söylemişti; canlı sitede "Exception 02" klibini izlerken
   ekranda hâlâ Exception 01 slaydının olduğunu gördüm. Transkripti saniye saniye yazdırınca
   (`.cache/transcripts/5juGJC_IQxo.json`, 202→211 sn) 5 klibin kaydığı ortaya çıktı; ayrıca 18 klip cümle
   ortasındaydı. `distill.py`'ye cümle sınırına hizalama eklendi, 33 klibin ilk/son cümlesi tek tek kontrol edildi.
4. İlk sürümde ajan bekleme döngüsü ve fallback için Pillow + `say` ile kendi "maskot" videomuzu üretmişti.
   Ödevin "üretme, seç" kuralına aykırı olduğunu fark edip kaldırttım; ikisi de artık kaynak videonun
   YouTube kesiti ve bunu `test_every_clip_is_a_short_range_with_source` / `test_wait_loop_is_a_source_video_range` zorluyor.
5. Holdout sonucu eşiğin altında kalınca ajanın holdout sorularına göre anahtar kelime eklemesine izin
   verilmedi; yalnızca altın setteki kaçak (`kopuyor`) düzeltildi ve bu commit mesajında yazıldı.
