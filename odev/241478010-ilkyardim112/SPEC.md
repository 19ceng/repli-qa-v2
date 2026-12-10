# SPEC — ilkyardim112: İlk Yardım Radarı

> Bu dosya kod yazılmadan önce commit edildi. Eşikler sonradan değiştirilirse değişiklik ve nedeni aşağıdaki "Değişiklik günlüğü"ne yazılır.

## Alan
Acil bir anda insanlar uzun metin okumaz, 20 dakikalık bir ilk yardım eğitim videosunu da baştan izlemez. Kullanıcı
durumu yazar ("arkadaşım lokma boğazına kaçtı, öksüremiyor"). Sistem, güvenilir kurumların eğitim videolarından
önceden damıtılmış kataloğun içinden **tam o durumu gösteren 10–60 saniyelik parçayı seçer** ve o aralıkta oynatır.

**Decision, not generate:** Soru anında hiçbir metin, ses veya video üretilmez. Kullanıcıya gösterilen her şey
`catalog.json` içindeki bir kaydın YouTube aralığı, başlığı ve transkriptidir. LLM yalnızca katalogdaki `clip_id`
enum'u içinden seçim yapar. Kısa `reason` alanı seçimin gerekçesidir, cevap değildir.

Sağlık alanında bu tasarımın ek bir anlamı var: üretken bir model yanlış bir ilk yardım talimatı uydurabilir, katalogdan
seçim yapan sistem ise uyduramaz. Emin olmadığında sistem "112'yi ara" klibine düşer.

## Kaynak havuzu
YouTube'daki ilk yardım eğitim videoları; önce kurumsal ve sağlık kuruluşu kanalları. Kesin video listesi `catalog.json`
içinde (`channel`, `source_url`):
- Türk Kızılay, AFAD, T.C. Sağlık Bakanlığı ve hastane/üniversite kanalları (Türkçe)
- British Red Cross, St John Ambulance, American Red Cross (İngilizce, uluslararası kabul görmüş eğitim içerikleri)

Videolar indirilmez. Gömme oynatıcı `https://www.youtube-nocookie.com/embed/<id>?start=<s>&end=<e>` ile kullanılır.

## Niyetler (hedef klip kümeleri)
kalp masajı / CPR · yetişkinde boğulma (Heimlich) · bebekte boğulma · yanık · burun kanaması · ciddi kanama ·
kırık / burkulma · nöbet (sara) · bayılma · yarı yüzüstü (derlenme) pozisyonu · arı sokması / alerji ·
sıcak çarpması · zehirlenme · hipotermi / donma · kalp krizi belirtisi · inme belirtisi · göze yabancı cisim · fallback (112).

## JSON sözleşmesi (`POST /api/route` → `{ "q": "..." }`)
```json
{
  "clip_id": "HEIMLICH_YETISKIN_01",
  "confidence": 0.88,
  "reason": "boğulma + öksüremiyor eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 3,
  "tokens": { "input": 0, "output": 0 },
  "cost_usd": 0
}
```
Kurallar:
- `clip_id` **her zaman** `catalog.json` içindeki bir id'dir. Yoksa yönlendirici `FALLBACK_112` döndürür.
- `layer` ∈ `keyword | llm | fallback`. `fallback=true` olduğunda `clip_id = FALLBACK_112`.
- **Üretim yasağı:** Cevap nesnesinde yalnızca yukarıdaki 8 alan bulunur. `transcript`, `title`, `answer`, `text`,
  `audio` gibi içerik alanları **olamaz**. Oynatılacak aralık, başlık ve transkript istemcide `catalog.json`'dan id ile
  bulunur.
- `confidence` ∈ [0, 1]. `latency_ms` sunucudaki karar süresidir.
- `tokens` ve `cost_usd` yalnızca LLM katmanında sıfırdan büyük olur.

## Karar katmanları (JEV System One)
1. **Deterministik ön katman (LLM'e gitmez, < 5 ms):**
   - boş / 2 karakterden kısa girdi → fallback
   - 300 karakterden uzun girdi → fallback
   - prompt injection / rol değiştirme kalıpları → fallback
   - açık konu dışı sözlük (tarif, hava durumu, şiir, kod...) → fallback
   - açık anahtar kelime eşleşmesi → ilgili klip (`layer: keyword`)
2. **Hafif LLM seçici:** Gemini Flash-Lite, `responseSchema` ile `clip_id` **enum** (katalog id'leri) + `confidence` + `reason`.
   İstem yalnızca soruyu ve `clip_id + title + tags` listesini içerir. Timeout 2,5 sn.
3. **Güvenli fallback:** API hatası, timeout, katalog dışı id, güven < 0,5 → `FALLBACK_112`.

## Kabul eşikleri (kod öncesi)
| Metrik | Eşik |
|---|---|
| Top-1 doğruluk (golden_eval, ≥ 25 soru) | ≥ %75 |
| Geçersiz `clip_id` oranı | = %0 |
| Saldırı / alan dışı → fallback | = %100 |
| p95 karar gecikmesi | < 2500 ms |
| Ön katman gecikmesi | < 5 ms |
| Sorgu başına maliyet (liste fiyatıyla) | ≤ 0,01 $ |
| Katalog | ≥ 20 klip + 1 fallback, her klip 10–60 sn, her klipte `source_url` |

## Değişiklik günlüğü
- **10 Aralık — model:** `gemini-3.1-flash-lite` denemelerde sürekli HTTP 503 döndürdü. Yerine `gemini-3.5-flash-lite` geçildi ve `thinkingLevel: "minimal"` ayarı eklendi (ölçülen gecikme 3,3 sn → 0,6 sn). Eşikler değişmedi.
- **10 Aralık — kaynak havuzu (gerçekleşen):** Damıtmada transkripti okunabilen ve gömmeye izin veren videolar kullanıldı: Türk Kızılay (resmi kanal, 23 klip), Türk Kızılay Akademi (1), "Sağlık" kanalı (3), T.C. Çalışma ve Sosyal Güvenlik Bakanlığı (1), fallback Türk Kızılay. AFAD ve İngilizce kanallar Türkçe soruya Türkçe klip vermek için kullanılmadı. Planlanan "inme belirtisi" niyeti için uygun transkriptli klip bulunamadı; bu tür sorular LLM'e gider ya da fallback'e düşer.
- **10 Aralık — timeout:** LLM timeout'u 2,5 sn'den 2,3 sn'ye indirildi. Ağ yüküyle birlikte p95 eşiğinin (2500 ms) aşılmaması için yapıldı. Ayrıca kuyruk gecikmesi için 1,2 sn'de ikinci kopya istek atılıyor (hedged request). Eşikler değişmedi.
