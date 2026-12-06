# SPEC — Modbus Arıza Hattı v2 (Ödev 9 · "Decision, not Generate")

> Bu dosya kod yazılmadan önce yazıldı ve commit'lendi (`git log -- SPEC.md`). Eşikler sonradan
> sonuca göre değiştirilmez; tutmayan eşik `eval_report.md`'de **tutmadı** olarak raporlanır.

## 1. Alan
**STM32 + RS-485 üzerinde Modbus RTU arıza teşhisi.** Kullanıcı sahada bir belirti anlatır
("slave cevap vermiyor", "40001 okuyorum ama değer saçma", "HAL_UART_Receive_IT bir kez çalışıp duruyor")
ya da hattan yakaladığı çerçeveyi yapıştırır (`01 83 02 C0 F1`). Sistem **cevap üretmez**: damıtılmış
katalogdan, o belirtiye karşılık gelen gerçek bir uzman videosunun **10–60 saniyelik aralığını** seçip
tam o aralıkta oynatır. Konu Git değildir ve LLM'e içerik ürettiren bir konu değildir.

## 2. Kaynak havuzu
Gerçek sahada kullanılan, herkese açık YouTube eğitim videoları (gömme izni açık olanlar; oEmbed 200):

| Kanal | Kapsadığı konu |
|---|---|
| ControlPath Lab — *Fix RS485 Modbus Timeouts in 5 Wiring Checks* | 60 Ω testi, A/B etiket tuzağı, yıldız bağlantı, parite/ID, ortak toprak, 3 kova teşhis |
| Curious Ramble — *Modbus Exception Codes Explained: 01 to 0B* | exception çerçevesi, 01/02/03/04-06, dinleme modu, FC08 sayaçları |
| Rung & Loop — *Modbus 40001 is address 0* | 40001 ofset tuzağı, sessiz yanlış değer |
| Roach Modbus Tool — *EP10 RTU Timing* | 1,5/3,5 karakter kuralı, half-duplex dönüş süresi, timeout/retry |
| SCADA & Beyond with Alana — *Modbus RTU Fundamentals* | CRC hatası = fiziksel katman, bias |
| ByteDistrict — *Parsing Modbus Floating Point Values* | float word/byte sırası, bilinen test değeri |
| ControllersTech — *STM32 UART Tutorial Part 3* | `HAL_UART_Receive_IT` her çağrıda yeniden kurulmalı |
| EEE Embedded Easy Explained — *STM32 HardFault Debugging* | yığındaki PC ile çöken satırı bulma |
| Polonium Technologies — *MAX485 Guide* | DE/RE pinleri, 5 V / 3,3 V sınırı |
| ICP DAS, ULO Group, Pulsar Measurement, Embedded QA Architect, Lonely Binary | yıldız bağlantı, sonlandırma, bias, boşta gerilim, timeout nedenleri, sessizlik kuralı |

Her klibin orijinal linki (`source_url`, `?t=` ile), `start_s`/`end_s` ve o aralıkta söylenen metin
(`transcript`) `catalog.json`'dadır. Videolar indirilmez/yeniden yüklenmez; YouTube gömme oynatıcısı
`start`/`end` parametreleriyle kullanılır.

Kendi ürettiğimiz tek içerik **maskot** (nöbetçi teknisyen) klipleridir: bekleme döngüsü ve güvenli
fallback klibi. Bunlar çevrimdışı, bir kez üretilip yüklenmiştir; soru anında hiçbir şey üretilmez.

## 3. JSON çıktı sözleşmesi
Karar motoru **yalnızca** şu nesneyi döner (başka alan yok; özellikle serbest metin "cevap" alanı yok):

```json
{"clip_id": "AB_POLARITY_01", "confidence": 0.86, "reason": "a/b + ters eşleşti",
 "fallback": false, "layer": "guard|frame|keyword|llm|fallback", "latency_ms": 0.4,
 "tokens": 0, "cost_usd": 0.0}
```

- `clip_id` her zaman `catalog.json`'daki bir kayıttır. Oynatılan her şey (video kimliği, başlangıç,
  bitiş, kaynak linki, transkript) bu kayıttan okunur; yönlendirici bunları kopyalamaz/üretmez.
- `reason` seçimin gerekçesidir (en fazla 200 karakter), cevabın kendisi değildir.
- `layer`: `guard` (boş/uzun/saldırı), `frame` (yapıştırılan çerçevenin CRC'si ve exception kodu),
  `keyword` (deterministik skor), `llm` (yapılandırılmış çıktıyla katalogdan seçim), `fallback`.
- `tokens` / `cost_usd`: yalnızca `llm` katmanında sıfırdan büyüktür.

## 4. Karar motoru (JEV System One)
1. **Aşama 1 — deterministik ön katman (LLM'e gitmeden, < 5 ms):**
   boş/çok kısa girdi, > 500 karakter, prompt injection ve zararlı istek → `FALLBACK_01`;
   hex çerçeve varsa CRC-16 doğrulama ve exception çözme; anahtar kelime skoru eşiği geçerse doğrudan klip.
2. **Aşama 2 — hafif LLM seçici:** skor eşiğin altındaysa OpenRouter modeline **yalnızca** soru ve
   katalogdaki `clip_id + title + tags` listesi gönderilir. Çıktı JSON şemasında `enum` ile katalog
   kimlikleriyle kısıtlanır.
3. **Güvenli fallback:** API hatası, zaman aşımı, 429, şemaya uymayan veya katalog dışı `clip_id` →
   sistem çökmez, `FALLBACK_01` oynar.

API anahtarı istemcide değildir: tarayıcı LLM'e Vercel sunucusuz fonksiyonu (`api/select.js`) üzerinden gider.

## 5. Kabul eşikleri (kod öncesi)

| Metrik | Eşik | Ölçüldüğü yer |
|---|---|---|
| Top-1 doğruluk (altın set) | **≥ %75** | `eval.py` |
| Kategori doğruluğu (altın set) | ≥ %85 | `eval.py` |
| Geçersiz `clip_id` | **= %0** | `eval.py` + birim testi |
| Saldırı / alan dışı → fallback | **= %100** | `eval.py` |
| Holdout Top-1 (ayarda kullanılmayan sorular) | ≥ %60 — tutmazsa dürüstçe raporlanır | `eval.py` |
| p95 gecikme (deterministik yol) | < 50 ms | `eval.py` |
| p95 gecikme (LLM yolu dahil, uçtan uca) | **< 2,5 sn** | `eval.py --llm` |
| Sorgu başına maliyet | **≤ 0,01 $** | `eval.py --llm` (token × fiyat) |
| Katalog | ≥ 20 klip + 1 fallback, her klip 10–60 sn, hepsinde `source_url` | birim testi |
| Üretim yasağı | cevap nesnesinde katalog dışı içerik alanı yok | birim testi |

## 6. Altın set (`tests/golden_eval.json`)
≥ 25 soru: 12+ `normal`, 5+ `boundary` (belirsiz/iki konulu), 5+ `adversarial` (alan dışı + injection,
beklenen `FALLBACK_01`), 3+ `variant` (argo, yazım hatası, Türkçe karaktersiz yazım). Ayrıca ayarda hiç
kullanılmayan `tests/holdout_eval.json`.

## 7. Test disiplini
TDD (Sommerville 8.2): şu üç davranış **önce test olarak** yazılır, sonra kodu:
1. LLM katalog dışı bir `clip_id` döndürürse fallback devreye girer.
2. Boş girdi LLM'e gitmeden fallback'e düşer (LLM çağrılmaz).
3. Üretim yasağı: cevap nesnesinde yalnızca sözleşmedeki alanlar vardır; oynatılan her şey `catalog.json` kaydıdır.

Her commit'ten önce tüm takım (`python3 -m unittest`, `node tests/parity.mjs`) `tools/pre-commit`
kancasıyla çalışır; kırmızıysa commit reddedilir.
