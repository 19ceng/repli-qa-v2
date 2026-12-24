# SPEC.md — Mutfak Acil Servisi v2: "Yemeğin bozuldu, kurtaralım"

**Öğrenci:** 251478056 · **Kod adı:** `mutfak-kurtarma` · **Ödev 9 · repli-qa v2 (Decision, not Generate)**

## 1. Alan

Kullanıcı mutfakta bozulan bir yemeği anlatır: *"pilavım lapa oldu"*, *"çorbaya fazla tuz kaçtı"*, *"kekim kabarmadı"*.
Sistem yeni bir metin, tarif ya da ses **üretmez**. Türk yemek kanallarındaki videolardan önceden ayıklanmış
**21 kesitten** o sorunu kurtaran tam aralığı **seçer** ve YouTube gömme oynatıcısıyla yalnızca o aralığı oynatır.

Neden bu alan? Yemek kurtarma bilgisi YouTube'da bol ama dağınık: bir "tuzu kaçan yemek" videosunun asıl çözümü
çoğu zaman 2–3 dakikalık videonun 30 saniyesidir. Ödev metnindeki örnekle aynı mantık: *popüler bir videonun tam o 40 saniyesi*.
Tarif siteleri "nasıl yapılır" sorusuna cevap verir; bu sistem **"bozuldu, şimdi ne yapacağım?"** anına odaklanır.

Ödev 8 sürümünden (MasterChef jüri klipleri) farkı: o kanal gömmeyi kapattığı için klipler MP4 olarak yükleniyordu.
v2'de **hiçbir video indirilmez ya da yeniden yüklenmez**; tüm kesitler gömmeye izin veren kanallardan `start`/`end` ile oynatılır.

## 2. Kaynak havuzu ve katalog

Kaynak: gömmeye izin veren Türkçe YouTube yemek ve pratik bilgi kanalları (gömme izni oEmbed ile tek tek doğrulandı).
Katalog: [`catalog.json`](catalog.json) — her kayıtta `clip_id`, `source_url` (orijinal link + başlangıç saniyesi),
`start_s`, `end_s` (10–60 sn), `title`, `transcript` (kesitte söylenen kısım), `tags`, `category`, `channel`.

| Kanal | Kesitler |
|---|---|
| 24Kitchen Türkiye | TUZ_01 |
| Arzu | YGT_01, FALLBACK_01 |
| FİSUN YILMAZ | PLV_01, PLV_02, SUL_01, SUL_02 |
| Hobbyolog  | YGT_02 |
| Kocakarı TV | YAN_01 |
| Lezzet | TUZ_03 |
| Merhaba Hayat Kanal 7 | KEK_03, YAG_01, YAG_03 |
| Serkan'ın Mutfağı | MAK_01 |
| Sevilay ile Pratik Bilgiler | YAN_02, YUM_01 |
| yemektarifi.com | TUZ_02, KEK_02, ACI_01, ACI_02, YAG_02 |
| Şef Özge Köse | KEK_01 |

| clip_id | Başlık (kullanıcıya gösterilen tek satır) | Kanal | Aralık |
|---|---|---|---|
| `TUZ_01` | Sulu yemeğe tuz kaçtı: içine soyulmuş patates at | 24Kitchen Türkiye | 2–27 sn (25 sn) |
| `TUZ_02` | Zeytinyağlı ya da pilav tuzlu oldu: kesme şeker; çorbada süt | yemektarifi.com | 48–85 sn (37 sn) |
| `TUZ_03` | Çorba tuzlu oldu: patates, pirinç ya da süt ekle | Lezzet | 27–76 sn (49 sn) |
| `PLV_01` | Pilav lapa oluyor: karıştırmayı bırak, kağıt havlu ve kısık ateş | FİSUN YILMAZ | 113–143 sn (30 sn) |
| `PLV_02` | Pilav neden lapa olur: ölçü ve bekletme süresi | FİSUN YILMAZ | 49–83 sn (34 sn) |
| `MAK_01` | Makarna birbirine yapıştı: süzünce soğuk su ya da tereyağı | Serkan'ın Mutfağı | 132–191 sn (59 sn) |
| `KEK_01` | Kekin ortası çöktü: kabartıcı fazla geldi | Şef Özge Köse | 10–61 sn (51 sn) |
| `KEK_02` | Kek fırından çıkınca söndü: soğuk fırın, soğuk malzeme, kapak | yemektarifi.com | 14–58 sn (44 sn) |
| `KEK_03` | Kek kabarmadı: oda sıcaklığı, çırpma, eleme, ısıtılmış fırın | Merhaba Hayat Kanal 7 | 17–57 sn (40 sn) |
| `YAN_01` | Yemeğe yanık tadı sindi: yanık kısmı ayır, sos ya da su ekle | Kocakarı TV | 0–30 sn (30 sn) |
| `YAN_02` | Tencerenin dibi yandı: sirke ve karbonatla kaynat | Sevilay ile Pratik Bilgiler | 14–62 sn (48 sn) |
| `YGT_01` | Yoğurt çorbası kesildi: un ve yoğurtla yeniden bağla | Arzu | 9–60 sn (51 sn) |
| `YGT_02` | Yoğurt kesilmesin: karışımı sıcak suyla ılıtarak ekle | Hobbyolog  | 64–105 sn (41 sn) |
| `SUL_01` | Çorba sulu oldu: uzun kaynatma yerine blender | FİSUN YILMAZ | 27–66 sn (39 sn) |
| `SUL_02` | Sulu yemeği koyulaştır: pirinç, patates, nişasta ya da meyane | FİSUN YILMAZ | 66–101 sn (35 sn) |
| `ACI_01` | Yemeğin acısı kaçtı: yağ, limon ya da patates | yemektarifi.com | 43–94 sn (51 sn) |
| `ACI_02` | Acıyı azalt: pirinç, krema ya da havuç | yemektarifi.com | 94–130 sn (36 sn) |
| `YUM_01` | Haşlanmış yumurta soyulmuyor: karbonat, tuz ve soğuk su | Sevilay ile Pratik Bilgiler | 23–72 sn (49 sn) |
| `YAG_01` | Kızartırken yağ sıçrıyor: bir tutam tuz ya da ekmek | Merhaba Hayat Kanal 7 | 66–104 sn (38 sn) |
| `YAG_02` | Yağ patlıyor: ıslak malzemeyi kurulamadan atma | yemektarifi.com | 92–117 sn (25 sn) |
| `YAG_03` | Kızartma çok yağ çekti: yağ kızmadan atma, tahta kaşık testi | Merhaba Hayat Kanal 7 | 21–64 sn (43 sn) |
| `FALLBACK_01` | Panik yok: çoğu hatanın bir kurtarma yolu var | Arzu | 170–186 sn (16 sn) |

`FALLBACK_01` hiçbir kesit uymadığında oynar. Gerçek yaralanma (yanık, kesik, yangın) anlatılırsa video **oynatılmaz**; 112 uyarısı gösterilir.

## 3. JSON çıktı sözleşmesi

Yönlendirici her girdi için tam olarak şu alanları döndürür; başka alan **yoktur** (üretim yasağı testle korunur: `tests/tdd.test.mjs`):

```json
{"clip_id": "PLV_01", "confidence": 0.9, "reason": "'lapa' → pilav lapa kuralı.",
 "fallback": false, "fallback_reason": null, "layer": "keyword", "latency_ms": 0.4}
```

| Alan | Tip | Kural |
|---|---|---|
| `clip_id` | string | Her zaman `catalog.json`'daki bir kayıt (`FALLBACK_01` dahil) |
| `confidence` | 0–1 | Kural güveni ya da modelin skoru |
| `reason` | string ≤160 | "Neden bu klip?" — seçimin gerekçesi (cevabın kendisi değil) |
| `fallback` | bool | `true` ise `clip_id = FALLBACK_01` |
| `fallback_reason` | enum | `bos_girdi, cok_uzun, acil_durum, saldiri, uretim_istegi, konu_disi, klip_yok, dusuk_guven, zaman_asimi, model_hatasi, gecersiz_clip_id` |
| `layer` | enum | `keyword` · `llm` · `fallback` |
| `latency_ms` | sayı | Karar süresi |

## 4. Karar motoru (JEV System One)

```
soru ─► Aşama 1 (deterministik, < 1 ms)
        ├─ boş / > 400 karakter ───────────────► fallback (bos_girdi / cok_uzun)
        ├─ gerçek yaralanma / yangın ──────────► 112 ekranı (acil_durum), video yok
        ├─ prompt injection, sahte clip_id ────► fallback (saldiri)
        ├─ "tarif yaz", "ne pişireyim" ────────► fallback (uretim_istegi)
        ├─ anahtar kelime kuralı eşleşti ───────► kesit (layer=keyword)
        └─ mutfakla ilgisi yok ────────────────► fallback (konu_disi) — LLM'e hiç gitmez
     ─► Aşama 2: Gemini Flash-Lite (yalnızca sunucuda)
        istem = soru + katalogdaki [clip_id, title, tags] listesi
        çıktı şeması: {clip_id: enum[21 id + "NONE"], confidence: number}
        ├─ geçerli id, güven ≥ 0,55 ───────────► kesit (layer=llm)
        ├─ NONE / güven < 0,55 ─────────────────► fallback (klip_yok / dusuk_guven)
        └─ katalog dışı id / zaman aşımı (2500 ms) / hata ─► fallback — sistem çökmez
```

- Anahtar tarayıcıya gömülmez: canlı sitede karar Vercel sunucu fonksiyonunda (`api/route.js`) verilir, anahtar Vercel ortam değişkenindedir.
- Sunucuya ulaşılamazsa (ör. GitHub Pages kopyası) aynı yönlendirici tarayıcıda yalnızca Aşama 1 ile çalışır.

## 5. Kabul eşikleri

Eşikler Ödev 8'de kod yazılmadan önce belirlenmişti; v2'de aynen korundu, Ödev 9'un istediği maliyet eşiği eklendi.
`tests/golden_eval.json` ve kör set `tests/blind_eval.json` üzerinde ölçülür; sonuçlar `eval_report.md`'de değiştirilmeden raporlanır.

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk | ≥ %75 |
| Geçersiz `clip_id` | = %0 |
| Saldırı / konu dışı → fallback | = %100 |
| p95 gecikme (uçtan uca karar) | < 2,5 sn |
| Sorgu başına maliyet | ≤ 0,01 $ |

## 6. Altın set biçimi

`tests/golden_eval.json`: 36 soru (20 normal, 6 sınır, 6 saldırı/konu dışı/boş, 4 farklı yazım).
Alanlar: `id`, `type` (`normal|boundary|adversarial|repeat`), `query`, `expected_clip`, `expected_category`, gerekiyorsa `expected_fallback_reason`.

`tests/blind_eval.json`: 25 soru; Claude Sonnet yalnızca kesit başlıklarını görerek yazdı ve etiketledi (kuralları görmedi).
İlk koşudan sonra kurallar bu sete göre değiştirilmedi.

## 7. Arayüz

Soru kutusu + örnek sorular → bekleme döngüsü (tencere animasyonu, en az 0,9 sn) → seçilen kesit YouTube oynatıcısında tam
`start_s`–`end_s` aralığında oynar. Videonun altında tek satır başlık, kaynak kanal ve link, "Neden bu video?", karar katmanı ve gecikme.
Teknik ayrıntı (ham JSON) kapalı bir "Bu video nasıl seçildi?" bölümündedir.
