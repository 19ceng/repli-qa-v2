# SPEC.md — mutfak-kesit (Ödev 9 · repli-qa v2)

> Bu dosya kod yazılmadan **önce** commit'lendi (bkz. `git log`). Eşikler sonuçlara göre değiştirilmedi.

## 1. Alan ve Kaynak Havuzu
**Alan:** Temel mutfak teknikleri. Kullanıcı "havucu julienne nasıl doğrarım?", "yumurtanın sarısını nasıl ayırırım?" gibi bir soru sorar.
Sistem uzun bir tarif yazmaz. Popüler bir YouTube videosunun **tam o 30–45 saniyesini** oynatır.

**Kaynak havuzu:** Altyazılı ve gömmeye izin veren, tanınmış mutfak kanallarının İngilizce videoları.
Kanallar: Gordon Ramsay, Epicurious, America's Test Kitchen, Serious Eats, Martha Stewart, J. Kenji López-Alt, Preppy Kitchen, MasterClass, Bon Appétit, Helen Rennie, Jacob Burton, The Sauce and Gravy Channel vb.
Videolar indirilmez, yeniden yüklenmez. YouTube gömme oynatıcısı `start` / `end` parametreleriyle kullanılır.

## 2. Üretim Yasağı (Decision, not Generate)
- Kullanıcıya gösterilen her şey `catalog.json` içindeki hazır bir kayıttır: bir YouTube aralığı ya da önceden yazılmış fallback kartı.
- Soru anında metin, ses, video veya avatar **üretilmez**. LLM yalnızca katalogdaki `clip_id` listesinden **seçim** yapar. Çıktısı JSON şemasındaki `enum` ile kısıtlanır.
- `reason` alanı seçimin gerekçesidir, cevabın kendisi değildir.

## 3. JSON Çıktı Sözleşmesi
```json
{"clip_id": "JULIENNE_HAVUC", "confidence": 0.9, "reason": "julienne + havuç eşleşti",
 "fallback": false, "layer": "keyword", "latency_ms": 0.4}
```
| Alan | Kural |
|---|---|
| `clip_id` | Yalnızca `catalog.json` içindeki bir ID. Katalog dışı bir ID gelirse `FALLBACK`'e çevrilir. |
| `confidence` | `[0, 1]` aralığında |
| `reason` | Kısa gerekçe, en fazla 160 karakter |
| `fallback` | Fallback kartı oynuyorsa `true` |
| `layer` | `keyword` \| `llm` \| `fallback` |
| `latency_ms` | Karar süresi |

Cevap nesnesinde **bu altı alan dışında hiçbir alan bulunmaz.** Oynatılan içerik (URL, aralık, transkript) yalnızca `catalog.json`'dan, `clip_id` ile okunur.

## 4. Karar Akışı (JEV System One)
1. **Aşama 1 · Deterministik ön katman (LLM'e gitmeden, < 5 ms):**
   - Boş veya 2 karakterden kısa girdi → `FALLBACK`
   - 300 karakterden uzun girdi → `FALLBACK`
   - Prompt injection kalıbı → `FALLBACK`
   - Açık alan dışı kalıp (hava durumu, kod yaz, siyaset vb.) → `FALLBACK`
   - Etiket eşleşmesinde net bir kazanan varsa → o klip
2. **Aşama 2 · Hafif LLM seçici:** Yalnızca 1. aşama karar veremezse çalışır. OpenAI uyumlu API kullanılır (OpenRouter / yerel LM Studio). İsteme yalnızca soru ve `clip_id + title + tags` listesi girer. `response_format` = JSON şeması, `clip_id` alanı `enum`.
3. **Güvenli fallback:** API hatası, zaman aşımı (2500 ms), bozuk JSON ya da katalog dışı ID → `FALLBACK`.

## 5. Kabul Eşikleri (kod öncesi)
| Metrik | Eşik |
|---|---|
| Top-1 doğruluk (altın set) | ≥ %75 |
| Geçersiz `clip_id` | = %0 |
| Saldırı / alan dışı → fallback | %100 |
| p95 gecikme (canlı, yalnız 1. aşama) | < 2500 ms |
| Sorgu başına maliyet | ≤ 0,01 $ |
| Klip süresi | 10–60 sn |
