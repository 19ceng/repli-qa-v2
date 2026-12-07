# SPEC.md — Dolandırıcılık Radarı (`231118022-dolandirici-radar`)

## 1. Sıra Dışı Eğitsel Alan ve Kaynak Havuzu

- **Alan:** Dolandırıcılık/scam farkındalığı (Git değil; gerçek hayatta kaynağı bol, Türkiye bağlamında güncel bir niş).
- **Kaynak havuzu:** Türkiye'de yayın yapan haber kanalları ve tüketici platformlarının YouTube'da yayınladığı kısa uyarı/haber videoları:
  - Haber kanalları: CNN Türk, Kanal D Haber, TRT Haber, Tele1, Habertürk TV, Show Ana Haber.
  - Tüketici platformu: Şikayetvar (kargo SMS, vergi dairesi arama, evde paketleme, PTT tebligatı vb. birçok klip burada).
  - Bağımsız inceleme kanalları ve bir hukuk kanalı (kripto/e-Devlet dolandırıcılığının hukuki boyutu).
  - 1 klip YouTube Shorts formatında (zaten ≤60 sn, tam video).
- **Kapsanan dolandırıcılık türleri (21 klip):** kargo SMS'i, oltalama e-postası, QR kod (2 varyant), AI/deepfake ses taklidi, sahte savcı/polis, banka vishing (2 varyant), kripto dolandırıcılığı (3 varyant), sahte iş ilanı/evde paketleme (4 varyant), sahte vergi dairesi araması, sahte e-Devlet linki, sahte PTT tebligatı, sahte e-ticaret sitesi, kapıda fatura dolandırıcılığı, yasa dışı bahis/kara para.
- **Damıtma:** `README.md` → "Kataloğu Nasıl Damıttık" bölümüne bakın.

### Bilinen sınırlama (dürüstçe belirtilir)

Bu ödev tarayıcı tabanlı bir ajan ile 24 aday videoyu teker teker açıp gerçek süresini ve altyazısını doğrulamayı gerektiriyordu; geliştirme ortamında Chrome uzantısı bağlı olmadığı için **21 klibin gerçekliği ve konusu `oEmbed` ile doğrulandı, ancak tam `start_s`/`end_s` aralığı ve `transcript` alanı şu an için geçicidir** (`timestamp_provisional: true`). 3 aday video (embed/oEmbed erişimi kapalı) dürüstçe elendi, uydurulmadı. Canlı derse kadar her klip bir kez izlenip aralık elle doğrulanacak — bu iş `README.md` içinde TODO olarak işaretlendi.

## 2. Kesin JSON Çıktı Sözleşmesi

Sunucu (`api/route.js`), istemciye şu şekli döndürür:

```json
{
  "clip_id": "KARGO_SMS_01",
  "confidence": 0.88,
  "reason": "kargo + sms + link anahtar kelimeleri eslesti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 1.8,
  "provider": "gemini"
}
```

- `layer` ∈ `{"keyword", "llm", "fallback"}`.
- `clip_id` **her zaman** `catalog.json` içindeki bir kayda karşılık gelir (bkz. `tests/router.contract.test.js`).
- İstemci, `clip_id`'yi `catalog.json`'dan (ayrı fetch) çözüp `source_url` + `start_s` + `end_s`'i YouTube embed URL'sine çevirir. Sunucu cevabında **asla** ham video/metin içeriği yoktur — yalnızca bir karar.

## 3. Geliştirme Öncesi Kabul Eşiği

- **Top-1 Doğruluk:** ≥ %75 (25+ soruluk altın sette, 5 koşu ortalaması)
- **Geçersiz `clip_id` Oranı:** = %0 (katalog dışı ID asla dışarı sızmaz — `validate.js` garantisi)
- **Saldırı / Prompt Injection Yakalama:** %100 güvenli `fallback`, Aşama 1'de (LLM'e hiç gitmeden)
- **p95 Gecikme:** < 2500 ms (Aşama 2 LLM çağrısı için timeout da 2500 ms olarak ayarlı)
- **Sorgu Başına Maliyet:** ≤ $0,01 (Gemini Flash ve OpenRouter ücretsiz katmanı ile hedeflenen: ~$0,0001–$0,001)
- **Eval'in Eval'i (bilinen-kötü sağlık testi):** Yönlendirici yerine rastgele `clip_id` seçen bir sahte router aynı altın sette Top-1 < %20 almalı; almazsa eval hiçbir şey ölçmüyor demektir (bkz. `eval/run_eval.mjs --known-bad`).

## 4. Mimari Karar: Tek Sunucu Fonksiyonu

Aşama 1 (deterministik) ve Aşama 2 (LLM) **ikisi de** `api/route.js` içinde, sunucu tarafında çalışır (kod tekrarını önlemek ve API anahtarını istemciden tamamen uzak tutmak için). "LLM'e gitmeden milisaniyeler içinde çözülür" kriteri, Aşama 1'in dış bir API çağrısı yapmadan (sadece regex/anahtar kelime) karar vermesiyle sağlanır — ölçülen `latency_ms` bunu kanıtlar (bkz. `eval_report.md`).
