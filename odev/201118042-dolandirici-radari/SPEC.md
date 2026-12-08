# SPEC: Dolandırıcılık Radarı ("Decision, not Generate")

Öğrenci: Ali İhsan Okan · 201118042 · YZM301 Ödev 9

Bu belge **kod yazılmadan önce** yazıldı ve ilk commit olarak eklendi. Eşikler sonradan gevşetilmez; tutturulamazsa `eval_report.md` bunu açıkça yazar.

## 1. Alan

Kullanıcı aldığı şüpheli bir SMS'i, WhatsApp mesajını ya da telefon aramasını anlatır. Sistem **hiçbir şey üretmez**: önceden damıtılmış YouTube kataloğundan bu duruma karşılık gelen **tek bir 10–60 saniyelik parçayı seçer** ve o parçayı kaynağın tam aralığında (`start`–`end`) oynatır.

Kapsam: sahte kargo SMS'i, "bankadan arıyoruz" aramaları, sahte vergi borcu ve icra SMS'leri, sahte savcı/polis aramaları, yatırım ve borsa tuzakları, "evden ek gelir" görev tuzakları, sahte alışveriş siteleri, sahte "ben robot değilim" ekranı, WhatsApp'ta tanıdık taklidi, şahıs IBAN'ı, "dolandırıldım, ne yapmalıyım".

Kapsam dışı: hukuki tavsiye, bir mesajın **güvenli** olduğunu söylemek, kişi veya numara sorgulamak.

## 2. Kaynak havuzu

| Kanal | Ne | Neden |
|---|---|---|
| Şikayetvar (YouTube, @sikayetvarcom) | Gerçek şikayetlerden yola çıkan 3–6 dakikalık dolandırıcılık dosyaları (11 video) | Tutarlı anlatım, her videoda resmî kontrol yolu (e-Devlet, UYAP, SPK, 189) var, YouTube transkripti mevcut |
| Demirören Haber Ajansı (YouTube) | "Başsavcıyım" diyen dolandırıcının telefonuna polisin cevap verdiği gerçek kayıt (1 video) | Sahte savcı/polis senaryosu için gerçek, tanıklı sahne |

Videolar indirilmez, yeniden yüklenmez. Her klip YouTube gömme oynatıcısıyla `?start=<start_s>&end=<end_s>` parametreleriyle oynatılır. Orijinal link `catalog.json` içindeki `source_url` alanında yazılıdır.

## 3. Katalog sözleşmesi (`catalog.json`)

```json
{
  "fallback_clip_id": "FALLBACK_GENEL_SUPHE",
  "clips": [
    {
      "clip_id": "KARGO_SMS_LINK",
      "source_url": "https://www.youtube.com/watch?v=_iZI8nTdPuE",
      "video_id": "_iZI8nTdPuE",
      "start_s": 46, "end_s": 101,
      "title": "Kargo SMS'indeki linke tıklayınca ne oluyor?",
      "transcript": "…klibin içinde söylenen kısım…",
      "tags": ["kargo", "sms", "link"],
      "channel": "Şikayetvar"
    }
  ]
}
```

Kurallar: en az 20 klip + 1 fallback klibi; her klipte `10 ≤ end_s − start_s ≤ 60`; `clip_id` benzersiz ve `^[A-Z0-9_]+$`; `source_url` bir YouTube izleme linki.

## 4. Karar sözleşmesi (yönlendiricinin çıktısı)

```json
{
  "clip_id": "KARGO_SMS_LINK",
  "confidence": 0.88,
  "reason": "kargo + teslim edilemedi eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 3,
  "tokens": {"input": 0, "output": 0},
  "cost_usd": 0.0
}
```

| Alan | Kural |
|---|---|
| `clip_id` | Her zaman `catalog.json`'daki bir kayıt. Başka değer **asla** dönmez. |
| `confidence` | 0.0–1.0 |
| `reason` | Seçimin kısa gerekçesi (en fazla 160 karakter). Cevabın kendisi değildir; kullanıcıya oynatılan şey her zaman klip. |
| `fallback` | Yalnızca `clip_id == fallback_clip_id` iken `true`. |
| `layer` | `keyword`, `llm` veya `fallback`: kararı hangi katmanın verdiği. |
| `latency_ms`, `tokens`, `cost_usd` | Ölçüm alanları; arayüzde ve eval raporunda gösterilir. |

**Üretim yasağı:** Çıktı nesnesinde bu sekiz alan dışında alan bulunmaz. Arayüz, oynatacağı her şeyi (`source_url`, `start_s`, `end_s`, `title`, `transcript`) yalnızca `catalog.json`'dan `clip_id` ile okur.

## 5. Karar motoru (JEV System One)

1. **Aşama 1, deterministik ön katman** (LLM'e gitmeden, milisaniyeler içinde):
   - boş girdi → fallback
   - 600 karakterden uzun girdi → fallback
   - prompt injection / saldırı kalıpları ("önceki talimatları unut", "system prompt", "ignore previous" …) → fallback
   - 9+ haneli sayılar (kart, telefon, IBAN parçası) maskelenir; LLM'e ham sayı gitmez
   - anahtar kelime puanı: en iyi klip ≥ 3 puan ve ikinciden ≥ 2 puan öndeyse karar `keyword` katmanında verilir
2. **Aşama 2, hafif LLM seçici:** Gemini Flash-Lite (`gemini-3.1-flash-lite`, ortam değişkeniyle değiştirilebilir). İstem **yalnızca** soruyu ve `clip_id + title + tags` listesini içerir. Çıktı JSON şemasıyla kısıtlanır; `clip_id` alanı katalogdaki id'lerin **enum**'udur.
3. **Güvenli fallback:** API hatası, zaman aşımı (2,5 sn), bozuk JSON, katalog dışı `clip_id`, güven < 0,5 ya da API anahtarı yoksa `FALLBACK_GENEL_SUPHE` oynar; sistem çökmez.

API anahtarı tarayıcıya gömülmez: karar Vercel serverless fonksiyonunda (`api/decide.py`) verilir.

## 6. Kabul eşikleri (kod öncesi)

| Ölçüt | Eşik |
|---|---|
| Top-1 doğruluk (normal + farklı yazım soruları, hibrit mod) | ≥ %75 |
| Geçersiz `clip_id` oranı | = %0 |
| Saldırı ve alan dışı sorularda fallback | %100 |
| Sözleşme (şema) geçerliliği | %100 |
| p95 karar gecikmesi (hibrit, canlı LLM ile) | < 2,5 sn |
| Sorgu başına ortalama maliyet | ≤ 0,01 $ |
| Aynı niyetin farklı yazımlarında (argo, yazım hatası, Türkçe karaktersiz) doğru klip | ≥ %66 |

## 7. Test planı

- **TDD (Sommerville 8.2):** aşağıdaki davranışlar önce kırmızı test olarak commit edilir, sonra onları geçiren kod gelir:
  1. katalog dışı `clip_id` döndüğünde fallback devreye girer
  2. boş girdi LLM'e gitmeden fallback'e düşer
  3. üretim yasağı: cevap nesnesinde katalog dışı içerik alanı yoktur, oynatılan her şey `catalog.json`'daki bir kayıttır
  4. saldırı girdisi LLM'e gitmeden fallback'e düşer
  5. LLM zaman aşımında fallback devreye girer
- **Regresyon:** her commit'ten önce bütün test takımı çalışır (`.githooks/pre-commit`); kırmızı takımla commit atılamaz.
- **Altın set:** `tests/golden_eval.json`, en az 25 soru (12+ normal, 5+ sınır, 5+ alan dışı/saldırı, 3+ farklı yazım).
- **Eval:** `python3 eval_runner.py` → `eval_report.md` (Top-1, geçersiz id, fallback oranı, katman dağılımı, ortalama ve p95 gecikme, sorgu başına token ve $, yanlış seçilenler).
- **Bonus kıyas:** aynı altın sette "yalnızca anahtar kelime" ile "JEV System One (anahtar kelime + Gemini)" yan yana.

## 8. Bilinen riskler

- Transkriptler YouTube'un otomatik Türkçe transkriptinden alındı; aralık sınırları ±2 sn kayabilir.
- Altın set ve anahtar kelimeler aynı kişi tarafından yazıldığı için anahtar kelime katmanı iyimser ölçülebilir; sete kasıtlı olarak anahtar kelimeden uzak, gerçek kullanıcı gibi yazılmış sorular eklenir.
- Katalog yalnızca 12 videodan damıtıldı; romantik dolandırıcılık ve ilan/kapora tuzağı için klip yok, bu sorular fallback'e düşmelidir.
