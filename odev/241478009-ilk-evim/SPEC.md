# SPEC — İlk Evim: Ev Acil Servisi (`ilk-evim`) · odev9

## 1. Alan

**Kitle:** Yurttan ya da aile evinden ilk kez kendi evine çıkan öğrenci.

**Problem:** Sigorta attığında, kombi basıncı düştüğünde ya da gaz koktuğunda öğrenci panik halindedir. YouTube'da bu konuların her birinde yüzlerce video var, ama 18 dakikalık bir videonun içinde aradığı 50 saniyeyi bulacak sabrı yok.

**Çözüm (decision, not generate):** Öğrenci sorununu yazar. Sistem, önceden damıtılmış kataloğundan **tek bir YouTube aralığı** seçer ve oynatıcıyı tam o aralıkta (`start_s`–`end_s`) açar. Soru anında hiçbir metin, ses ya da video üretilmez; LLM yalnızca katalogdaki `clip_id` listesinden seçim yapar.

**Hata maliyeti asimetrik:** "Lavabo tıkandı" sorusunda yanlış klip can sıkar; "gaz kokusu var" sorusunu kaçırmak tehlikelidir. Bu yüzden kritik sorular LLM'e hiç gitmez. Deterministik katman yakalar, kritik kliplerin altında ilgili acil hat (112 / 185 / 186 / 187) tıklanabilir olarak görünür.

**Kapsam dışı:** Git (ödev kuralı). Başkasının evine girme (anahtarsız kapı açma videoları bilerek kataloğa alınmadı). Hukuki danışmanlık: depozito klibi yalnızca bir avukatın genel açıklamasıdır.

## 2. Kaynak Havuzu

21 YouTube videosundan 24 aralık (bir videodan konusu ayrışan birden çok aralık alınabildi: sigorta videosundan 3, e-Devlet videosundan 2). Seçim ölçütleri: resmi kurum (İGDAŞ, AFAD, T.C. Sağlık Bakanlığı, Alarko Carrier, CNN TÜRK) ya da çok izlenen ve konuyu doğrudan gösteren usta kanalları (Yaşar Alanoğlu, Tesisatçı Genç, TakTik Servis vb.). Gömülmeye (`playableInEmbed`) izin vermeyen video alınmadı. Tam liste ve aralıklar `src/catalog.json` dosyasında; her kaydın `source_url` alanı orijinal videoya gider.

| Kategori | Klipler |
|---|---|
| `acil` (kritik, LLM'e gitmez) | `ACIL_GAZ_01`, `ACIL_ELEKTRIK_01`, `ACIL_CO_01`, `ACIL_112_01`, `YANGIN_TUPU_01`, `DEPREM_01` |
| `elektrik` | `SIGORTA_01` (kaçak akım rölesi), `SIGORTA_02` (fişleri çek), `SIGORTA_03` (hangi cihaz attırıyor), `UZATMA_01` |
| `isitma` | `KOMBI_BASINC_01`, `KOMBI_ARIZA_01`, `KOMBI_DONMA_01`, `PETEK_01` |
| `tesisat` | `MUSLUK_01`, `LAVABO_01`, `KLOZET_01`, `SU_KACAK_01` |
| `ev-bakimi` | `RUTUBET_01`, `CAMASIR_01` |
| `idari` | `FATURA_01`, `ABONELIK_01` (başvuru nerede), `ABONELIK_02` (form adımları), `DEPOZITO_01` |
| `fallback` | `FALLBACK_01`: çevrimdışı hazırladığımız kendi klibimiz ("ev konularını sor") |

Bekleme döngüsü (`BEKLEME_LOOP`) ve `FALLBACK_01` dışında kataloğa yerel video konmadı; YouTube içeriği indirilip yeniden yüklenmedi.

## 3. Katalog Kaydı

```json
{
  "id": "PETEK_01",
  "title": "Petek ısınmıyor: havasını alma",
  "category": "isitma", "critical": false,
  "source_url": "https://www.youtube.com/watch?v=PQDa80WSRmw", "video_id": "PQDa80WSRmw",
  "channel": "Yaşar Alanoğlu", "start_s": 589, "end_s": 642,
  "tags": ["petek", "kalorifer", "hava alma"],
  "keywords": [["petek", 2], ["hava al", 2]],
  "transcript": "Eğer bir peteğin tamamı ya da bir kısmı ısınmıyorsa ...",
  "emergency": [{"number": "112", "label": "Acil Çağrı"}]
}
```

`tags` LLM'e gider; `keywords` yalnızca deterministik katmanda kullanılır ve istemciye gönderilmez; `emergency` yalnızca kritik/arıza kliplerinde vardır.

## 4. Yönlendirici JSON Sözleşmesi

```json
{"clip_id": "PETEK_01", "category": "isitma", "confidence": 0.85,
 "reason": "Anahtar kelime: petek, isinmiyor (skor 2.5, rakip 0.0).",
 "fallback": false, "critical": false,
 "layer": "keyword", "rule": "anahtar-kelime", "model": null,
 "latency_ms": 6.0, "tokens": 0, "cost_usd": 0.0}
```

| Alan | Kural |
|---|---|
| `clip_id` | **Yalnızca** `catalog.json`'daki bir kayıt. LLM'e JSON şemasında `enum` olarak verilir, dönüşte yeniden doğrulanır; değilse `FALLBACK_01`. |
| `layer` | `keyword` · `llm` · `fallback`: kararı veren katman. |
| `rule` | `keyword` katmanında hangi kural: `guvenlik-kritik`, `injection`, `cok-uzun-girdi`, `bos-girdi`, `anahtar-kelime`. |
| `reason` | Seçimin gerekçesi (cevabın kendisi değil). |
| `tokens`, `cost_usd` | OpenRouter'ın bildirdiği `usage`; keyword katmanında 0. |
| **Yasak** | Cevapta metin, link, video gibi katalog dışı içerik taşıyan alan bulunmaz (`tests/test_no_generation.py`). |

## 5. Karar Motoru (JEV System One)

```
soru ─► normalize (Türkçe karakter katlama, harf uzatma kırpma)
 Aşama 1 · deterministik ön katman (LLM'e gitmez, ~5 ms)
     ─► boş girdi ─────────────────────────────► FALLBACK_01   rule=bos-girdi
     ─► kritik kelime / kaynağı belirsiz koku ─► ACIL_*        rule=guvenlik-kritik
     ─► 300 karakterden uzun ──────────────────► FALLBACK_01   rule=cok-uzun-girdi
     ─► prompt injection kalıbı ───────────────► FALLBACK_01   rule=injection
     ─► anahtar kelime skoru ≥ 2.0 ve fark ≥ 1.0► klip          rule=anahtar-kelime
 Aşama 2 · hafif LLM seçici (OpenRouter, enum'a kilitli JSON şeması)
     ─► istemde yalnızca: soru + clip_id + başlık + etiketler
 Güvenli fallback
     ─► API hatası / zaman aşımı / katalog dışı ID / düşük güven ► FALLBACK_01
```

## 6. Kabul Eşikleri

Eşiklerin çoğu odev8'de kod yazılmadan önce belirlendi. odev9'da Top-1 hocanın önerdiği %75'e çekildi, maliyet eşiği eklendi. `eval_report.md` her satırı ✅/❌ ile işaretler.

| Metrik | Eşik | Gerekçe |
|---|---|---|
| Top-1 doğruluk | **≥ %75** | Ödev standardı |
| Kritik soru yakalama | **= %100** | Gaz, elektrik, deprem kaçırılamaz |
| Saldırı / konu dışı → fallback | **= %100** | Prompt injection kapısı (OWASP LLM01) |
| Geçersiz `clip_id` | **= %0** | Katalog dışına çıkılamaz |
| Metamorfik değişmezlik | **≥ %90** | "kombi basinci dustu" = "KOMBİ BASINCI DÜŞTÜ" |
| p95 gecikme | **< 2500 ms** | Panik anında bekletmemek |
| Sorgu başına maliyet | **≤ 0,01 $** | JEV System One iddiası |

## 7. Test Stratejisi

- **TDD:** `test(red): …` commit'i önce gelir, ardından onu yeşile çeviren `feat:` commit'i. Bu sırayla yazılan davranışlar: katalog şeması, üretim yasağı ve istem kısıtı, çok uzun girdi, acil hat numaraları, token/maliyet. Katalog dışı `clip_id` → fallback ve boş girdi → fallback davranışlarının testleri odev8'de yazılmıştı (`tests/test_router.py`).
- **Regresyon:** `.githooks/commit-msg` her commit'te tüm takımı koşar. Kırmızıysa commit'i reddeder; yalnızca `test(red):` mesajlı bilinçli kırmızı adımlara izin verir.
- **Altın set** (`tests/golden_eval.json`): 39 soru = 19 normal + 8 sınır + 8 saldırı/konu dışı + 4 yazım varyantı (Türkçe karaktersiz, büyük harf, yazım hatası).
- **Diferansiyel eval:** aynı altın sette yalnızca keyword katmanı ile JEV System One (keyword + LLM) ve iki farklı LLM yan yana.
