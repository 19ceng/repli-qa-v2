# SPEC.md — Dolandırıcılık Radarı (`241478013-dolandiricilik-radari`)

> Bu dosya **kod yazılmadan önce** yazıldı. Eval sonuçları buradaki eşiklerle karşılaştırılır (`eval_report.md`).

## 1. Alan ve Problem

**Dolandırıcılık Radarı:** Kullanıcı başına geleni anlatır: "Kargom adres hatası yüzünden teslim edilemedi diye SMS geldi",
"Kendini savcı olarak tanıtan biri aradı". Sistem bu duruma denk gelen **önceden damıtılmış tek bir video parçasını**
(10–60 sn) YouTube'daki orijinal kaynağından, tam aralığında oynatır.

**Neden "üret" değil "seç"?** Dolandırıcılık konusunda uydurulmuş bir tavsiye doğrudan para kaybettirir
(ör. "linke girip bilgilerini güncelle"). Seçen sistem katalog dışına çıkamaz: her cevap, bir kurumun veya uzmanın
kamuya açık videosundaki gerçek bir uyarıdır. Soru anında **hiçbir metin, ses ya da video üretilmez.**

## 2. Kaynak Havuzu

Türkçe, herkese açık, gömülmeye izin veren YouTube videoları (tam liste ve aralıklar `catalog.json` içinde):

| Kanal | Tür | Kullanım |
|---|---|---|
| Kasap — "Kargo SMS'inden Yapay Zekâ Sesine" | 15 dk derleme, 10 yöntem + bonuslar | Her yöntem ayrı bir parça |
| Evham Efendi — "Anne Bu Benim Yeni Numaram" | WhatsApp / kod / ses taklidi skeci | 3 parça |
| Şikayetvar | Sahte site, FAST "Ödeme İste", sahte iş ilanı | 4 parça |
| Garanti BBVA | Yatırım vaadiyle dolandırıcılık | 1 parça |
| atv, Show TV, TGRT, CNN Türk, Haber Saati | Haber bültenleri (e-Devlet kopyası, polis/savcı, mobil onay, ATM, kart kopyalama, aşk vaadi) | 7 parça |
| siberkafa, 1000xBite | Oltalama, kargo SMS canlandırması | 2 parça |

Klipler kaynaktan **indirilmez**; YouTube gömme oynatıcısı `start`/`end` parametreleriyle oynatılır.
Bekleme döngüsü ve kapsam dışı fallback klibi bizim önceden ürettiğimiz kısa videolardır (soru anında üretim yok).

## 3. Kesin JSON Çıktı Sözleşmesi

Karar motoru (`src/decide.py::Decider.decide`) her girdiye **yalnızca** şu alanları döndürür:

```json
{
  "clip_id": "KARGO_SMS_01",
  "confidence": 0.88,
  "reason": "kargo + sms + adres eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 0.6,
  "tokens": 0,
  "cost_usd": 0.0
}
```

| Alan | Kural |
|---|---|
| `clip_id` | `catalog.json` içindeki bir ID (enum). Başka hiçbir değer dönemez. |
| `confidence` | `0.0–1.0` |
| `reason` | Kısa seçim gerekçesi (en fazla 160 karakter). Cevabın kendisi değildir. |
| `fallback` | `clip_id` bir fallback klibiyse `true` |
| `layer` | `keyword` · `llm` · `fallback` |
| `latency_ms`, `tokens`, `cost_usd` | Ölçüm alanları |

**Üretim yasağı (test ile zorlanır):** Cevap nesnesinde bu 8 alan dışında alan yoktur. Arayüzün oynattığı başlık, kaynak
linki, aralık ve transkript **yalnızca** `catalog.json`'daki kayıttan okunur.

## 4. Karar Akışı (JEV System One)

1. **Aşama 1 — deterministik ön katman** (LLM'e gitmez, < 5 ms):
   - boş / çok kısa (< 3 harf) → `FALLBACK_GENEL`
   - çok uzun (> 400 karakter) → `FALLBACK_KAPSAM_DISI`
   - prompt injection / saldırı kalıbı → `FALLBACK_KAPSAM_DISI`
   - açık anahtar kelime eşleşmesi (skor ≥ 3 ve ikinci adaydan fark ≥ 2) → o klip
2. **Aşama 2 — hafif LLM seçici:** Gemini Flash (veya OpenRouter). İstem **yalnızca** soruyu ve
   `clip_id + title + tags` listesini içerir. Çıktı JSON şemasıyla, `clip_id` **enum** olarak kısıtlanır.
3. **Güvenli fallback:** API hatası, zaman aşımı (`ROUTER_TIMEOUT_MS`), bozuk JSON veya katalog dışı `clip_id` → `FALLBACK_GENEL`.

## 5. Kod Öncesi Kabul Eşikleri

| Metrik | Eşik |
|---|---|
| Top-1 doğruluk (altın set, hibrit mod) | **≥ %75** |
| Geçersiz `clip_id` | **= %0** |
| Saldırı / alan dışı → fallback | **= %100** |
| p95 gecikme | **< 2500 ms** |
| Sorgu başına ortalama maliyet | **≤ 0,01 $** |
| Cevap nesnesinde katalog dışı içerik alanı | **= 0** |
