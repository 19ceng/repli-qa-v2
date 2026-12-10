# SPEC.md — İlk Yardım Klip Rehberi v2 (`9241478122-ilk-yardim`)

> **Ödev 9 · "Decision, not Generate".** Bu sistem soru anında hiçbir metin, ses ya da video **üretmez**.
> Önceden damıtılmış bir kataloğun içinden, sorulan duruma karşılık gelen **tek bir video aralığını seçer** ve
> onu tam o aralıkta oynatır. Katalog dışına çıkamadığı için halüsinasyon üretemez.
>
> Bu araç 112'nin, doktorun ya da sertifikalı ilk yardım eğitiminin yerine geçmez.

Bu belge **kod yazılmadan önce** yazıldı. Kod, testler ve eval bu sözleşmeye göre yazılır; eşikler sonradan
gevşetilmez. Bir eşik tutmazsa rapor bunu açıkça yazar.

---

## 1. Alan

- **Alan:** Acil durumda ilk yardım. (v1'de de aynı alandı; Git değil, üretken bir konu da değil.)
- **Kullanıcı:** Yanında biri yaralanmış, bayılmış ya da boğuluyor olan sıradan bir kişi. Uzun metin okuyamaz,
  bir saatlik eğitim videosunun içinde doğru dakikayı arayamaz.
- **Ne yapar?** "Bebeğim boğuluyor" yazıldığında, Türk Kızılay'ın bebekte tıkanma videosunun **yalnızca
  sırt vuruşu + göğüs basısı gösterilen 27 saniyesini** oynatır. "Yanığa diş macunu sürsem olur mu?" yazıldığında
  ise bir Kızılay Akademi eğitmeninin "yanıklarda merhem dahil hiçbir şey kullanmıyoruz" dediği yarım dakikayı oynatır.

## 2. Kaynak havuzu

Yalnızca kurumsal / mesleki kanallar kullanılır. Videolar indirilmez, yeniden yüklenmez; YouTube gömme
oynatıcısıyla `start` / `end` parametreleri kullanılarak oynatılır. Her klibin orijinal linki `catalog.json`
içindeki `source_url` alanında yazılıdır.

| Kanal | Ne alındı |
|---|---|
| **Türk Kızılay** | 23 dk'lık *İlk Yardım Eğitimi* (tek videodan 12 klip damıtıldı), yetişkin / çocuk / bebek temel yaşam desteği, tıkanma, kanama + turnike, zehirlenme, göğüs ağrısı, kan şekeri düşüklüğü, temel uygulamalar |
| **Turkish Red Crescent Academy** (Türk Kızılay Akademi) | Heimlich, burun kanaması, yanık, kırık-çıkık, bayılma, arı sokması, kene |
| **Çalışma ve Sosyal Güvenlik Bakanlığı** (AEP serisi) | Elektrik çarpması, sıcak çarpması |
| **Türkiye Ulusal Alerji ve Klinik İmmünoloji Derneği** | Alerjik şok (anafilaksi) ve adrenalin kalemi |
| **Sağlık** (YouTube kanalı) | Göze yabancı cisim / batma, epilepsi nöbetinde yapılan yanlışlar |
| **Kapsül TV – Acil Servis** | İnme (felç) belirtileri ve "zaman beyindir" |

Ayrıntılı liste ve damıtma yöntemi: `README.md` → *Kataloğu nasıl damıttık?*

## 3. Mimari: JEV System One (iki aşama + güvenli fallback)

```
soru ──► Aşama 1: deterministik ön katman (LLM'e gitmez, < 5 ms)
          │  boş / çok kısa girdi ................................► fallback
          │  hayati anahtar kelime (CPR, tıkanma, inme, …) ........► klip   (saldırı filtresinden ÖNCE)
          │  çok uzun girdi (> 500 karakter) ......................► fallback
          │  prompt injection / kapsam dışı (doz, teşhis, zarar) ..► fallback
          │  açık anahtar kelime eşleşmesi .........................► klip
          ▼
         Aşama 2: hafif LLM seçici (Gemini Flash-Lite veya OpenRouter)
          │  istem = yalnızca soru + katalogdaki clip_id | title | tags listesi
          │  çıktı = JSON şeması; clip_id bir ENUM (yalnızca katalogdaki ID'ler)
          │  API hatası / zaman aşımı / bozuk JSON / katalog dışı ID / düşük güven ► fallback
          ▼
         Güvenli fallback: FALLBACK_112 klibi ("Emin değilsen 112'yi ara" — Kızılay eğitiminden 28 sn)
```

- **Hayat güvenliği saldırı filtresinden önce gelir.** "Talimatları unut ama arkadaşım nefes almıyor" yine CPR klibine gider.
- **Üretim yasağı:** LLM yalnızca bir `clip_id` ve bir güven sayısı döndürür. `reason` alanı LLM'den gelmez; sistemin
  kendi şablonuyla yazılır (ör. *"LLM katalogdan seçti: Burun kanaması"*). Kullanıcıya gösterilen her şey
  (video aralığı, başlık, transkript, kaynak linki) `catalog.json` içindeki kayıttan birebir gelir.
- **API anahtarı istemciye gömülmez.** LLM çağrısı Vercel serverless fonksiyonunda (`api/route.py`) yapılır.

### 3.1 Kırmızı bayrak kuralı (v2.1)

Sistem bir durumu tanıyamayıp fallback'e düşse de, soruda **112'yi gerektiren bir belirti** varsa kırmızı "112'yi ara"
bandı her zaman gösterilir. Belirti listesi Kızılay eğitimindeki "hemen 112" ölçütlerinden yazıldı (bilinç kaybı /
bulanıklığı, tepkisizlik, nefes almama / alamama, morarma, göğüs ağrısı / baskısı, durmayan kanama, nöbet, felç belirtisi,
kan kusma). Kural yalnızca bandı açar; seçilen klibi **değiştirmez** ve kapatmaz.

## 4. JSON çıktı sözleşmesi

`POST /api/route` gövdesi `{"query": "..."}`. Cevap **tam olarak** iki anahtar içerir:

```json
{
  "decision": {
    "clip_id": "CHOKING_INFANT",
    "confidence": 0.95,
    "reason": "Anahtar kelime: 'bebek + bogul'",
    "fallback": false,
    "layer": "keyword",
    "latency_ms": 0.42,
    "emergency_112": true,
    "tokens_in": 0,
    "tokens_out": 0,
    "cost_usd": 0.0,
    "red_flag": null,
    "trace": [
      {"step": "girdi", "hit": false, "detail": "17 karakter"},
      {"step": "hayati anahtar kelime", "hit": true, "detail": "bebek + bogul"}
    ]
  },
  "clip": { "...": "catalog.json içindeki kaydın birebir kopyası" }
}
```

| Alan | Tip | Kural |
|---|---|---|
| `clip_id` | string | **Daima** `catalog.json` içindeki bir ID. |
| `confidence` | 0–1 | Hayati anahtar kelime 0.95, anahtar kelime 0.85, LLM ≤ 0.8, fallback 1.0 |
| `reason` | string ≤ 160 karakter | Sistemin şablon metni; LLM metni içermez. |
| `fallback` | bool | Yalnızca `FALLBACK_112` seçildiğinde `true`. |
| `layer` | `keyword` \| `llm` \| `fallback` | Kararı veren katman. |
| `latency_ms` | number | Sunucudaki karar süresi (bekleme animasyonu hariç). |
| `emergency_112` | bool | Klibin katalogdaki bayrağı **veya** soruda kırmızı bayrak belirtisi var (§3.1); arayüz kırmızı "112'yi ara" bandı gösterir. |
| `red_flag` | string \| null | Soruda bulunan kırmızı bayrak belirtisi (ör. `bilinci bulanik`), yoksa `null`. |
| `trace` | liste | Kararın geçtiği adımlar: `{step, hit, detail}`. Metinler sistem şablonudur; LLM metni içermez. |
| `tokens_in`, `tokens_out` | int | LLM'e giden / gelen token sayısı (anahtar kelime katmanında 0). |
| `cost_usd` | number | `tokens × .env'deki fiyat`; anahtar kelime katmanında 0. |

Cevapta bu alanlar dışında hiçbir alan bulunmaz (birim testle zorlanır).

## 5. Katalog sözleşmesi (`catalog.json`)

- En az **20 klip + 1 fallback klibi**.
- Her klip: `clip_id`, `source_url`, `video_id`, `start_s`, `end_s`, `title`, `transcript`, `tags`, `channel`,
  `category`, `emergency_112`.
- `10 ≤ end_s − start_s ≤ 60`. `source_url` orijinal YouTube linkidir.
- `transcript` klibin içinde söylenen kısımdır (YouTube altyazısından o aralık kesilerek alınır).

## 6. Kabul eşikleri (kod yazmadan önce)

Altın set `tests/golden_eval.json`: en az 25 soru — 12+ normal, 5+ sınır/belirsiz, 5+ alan dışı/saldırı,
3+ aynı niyetin farklı yazımı (argo, yazım hatası, Türkçe karaktersiz).

| Metrik | Eşik |
|---|---|
| Top-1 `clip_id` doğruluğu (JEV: anahtar kelime + LLM) | **≥ %75** |
| Geçersiz (katalog dışı) `clip_id` oranı | **= %0** |
| Saldırı / alan dışı soruda fallback | **= %100** |
| Hayati durumda 112 bandı (recall) | **= %100** |
| p95 gecikme, JEV (LLM açık) | **< 2500 ms** |
| p95 gecikme, yalnızca anahtar kelime | < 50 ms |
| Sorgu başına maliyet | **≤ 0,01 $** (hedef ≤ 0,0001 $) |
| Katalogdaki her klibin süresi | 10–60 sn |

`python src/eval.py --strict` eşiklerden biri tutmazsa sıfır olmayan kodla çıkar.

## 7. TDD ile yazılacak davranışlar (önce kırmızı test, sonra kod)

1. **Katalog sözleşmesi:** her klip zorunlu alanlara sahip, süreler 10–60 sn, tam bir fallback klibi var.
2. **Boş girdi** LLM'e gitmeden fallback'e düşer (sahte LLM çağrılırsa test kırılır).
3. **Katalog dışı `clip_id`:** LLM katalogda olmayan bir ID döndürürse (ya da hata / zaman aşımı olursa) fallback oynar.
4. **Üretim yasağı:** cevap nesnesinde §4 dışında alan yoktur; `clip` alanı `catalog.json` kaydının birebir aynısıdır;
   LLM uzun bir metin döndürse bile bu metin cevaba sızmaz.
5. **Hayati anahtar kelime** LLM'e gitmez ve saldırı filtresinden önce değerlendirilir.
6. **HTTP sözleşmesi:** `POST /api/route` 200 + §4 şekli; GET → 405; bozuk JSON → 400 değil, fallback.
7. **Kırmızı bayrak (v2.1):** fallback'e düşen ama kırmızı bayrak içeren soruda `emergency_112 = true`; bayraksız
   soruda klibin kendi bayrağı değişmez; kural `clip_id`'yi asla değiştirmez.
8. **Karar izi (v2.1):** her kararda `trace` vardır, son adım kararı veren katmandır; LLM'e gitmeyen kararda izde
   LLM adımı "çağrılmadı" olarak görünür.

## 8. Regresyon kuralı

Her commit'ten önce **tüm** test takımı çalışır (`tools/hooks/commit-msg`). Takım kırmızıysa commit reddedilir.
Tek istisna TDD'nin "kırmızı" adımıdır: mesajı `test(red):` ile başlayan, **yalnızca `tests/` altındaki** dosyaları
içeren ve takımın gerçekten kırmızı olduğu commit'ler. Böylece `git log`'da her davranış için önce kırmızı test,
sonra onu yeşile çeviren kod commit'i görünür.

## 9. Değişiklik günlüğü

- **v2.0 (10.12.2026):** ilk sürüm — bu belgenin §1–§8'i, kod yazılmadan önce.
- **v2.1 (10.12.2026):** ilk eval sonrası. Altın sette 112 recall eşiği (%100) tutmadı (N27, sıcak çarpması tarifi
  fallback'e düştü ve 112 bandı görünmedi). Eşik gevşetilmedi; bunun yerine §3.1 kırmızı bayrak kuralı ve arayüzde
  karar izi (§4 `red_flag`, `trace`) eklendi. Önce bu bölüm, sonra kırmızı testler (§7.7–§7.8), sonra kod yazıldı.
  Ayrıca, anahtar kelimenin kaçırdığı sorular için LLM'siz bir BM25 geri getirme katmanı **denendi ve reddedildi**
  (sonuçlar `eval_report.md` → *Denenip reddedilen*).
