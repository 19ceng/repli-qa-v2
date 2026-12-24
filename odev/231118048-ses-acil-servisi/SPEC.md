# SPEC.md: Ses Acil Servisi v2

> Bu belge ve `tests/` altındaki iki soru seti, karar motorundan **önce** yazıldı. Eşikler ölçüm sonucuna göre değiştirilmez.

## 1. Alan

Evde kayıt yapan ya da sahneye çıkan biri sorununu teknik adıyla değil, duyduğu şeyle anlatır: "p harfi patlıyor", "sesim kulaklığa geç geliyor". Cevap YouTube'da vardır ama 20 dakikalık bir videonun ortasındadır. Ses Acil Servisi o videonun **yalnızca ilgili 10–60 saniyesini** oynatır.

**Sistem cevap üretmez.** Geçen hafta klipleri kendimiz üretmiştik; bu hafta her klip, gerçek bir eğitmenin yayındaki videosundan bir aralıktır.

Kapsam dışı: tıbbi kulak şikâyetleri, ekipman markası tavsiyesi, cihaz tamiri, çok turlu sohbet.

## 2. Kaynak havuzu

Türkçe ses eğitimi veren, gömülmeye açık YouTube videoları:

| Konu | Kanallar |
|---|---|
| Vokal kaydı | Orçun Ayata - Mix Akademisi, Emre Yücelen Şan Dersi |
| Oda akustiği | Kutay Yavuz TR, Robolink |
| Miks | Yigit Diri, Recording Arts (RA), Ali Ozan KARCI, Oğuzhan Hüseyinoğlu, Ev Stüdyosu, İlker Uçarer, SyroBell |
| Kayıt sistemi | Yigit Diri, Aranjör Alparslan Öztürk, SERDAR ATALAY, Sercan Solmaz, Barış Demirel |
| Sahne ve enstrüman | Maydanoz Müzik TV, Eğitim & İş Dünyası, ENGİN GÖLPINAR |

Videolar indirilmez, yeniden yüklenmez. Gömme oynatıcı `start` ve `end` ile çalışır; her klipte orijinal bağlantı bulunur.

## 3. JSON sözleşmesi

`POST /api/ask`, gövde `{"query": "..."}`:

```json
{
  "clip_id": "POP_FILTRE_01",
  "confidence": 0.9,
  "reason": "Sorudaki eşleşme: p harfi + patla",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 1
}
```

| Alan | Kural |
|---|---|
| `clip_id` | Yalnızca `catalog.json` içindeki bir kimlik |
| `confidence` | 0 ile 1 arasında sayı |
| `reason` | Seçimin gerekçesi, en fazla 160 karakter. **Kod tarafından şablondan kurulur; modelin yazdığı metin kullanıcıya hiç ulaşmaz** |
| `fallback` | `clip_id` yedek klipse ve yalnızca o zaman `true` |
| `layer` | Kararı veren katman: `keyword`, `llm` ya da `fallback` |
| `latency_ms` | Karar süresi; videonun yüklenmesi dahil değil |

Bu altı alanın dışında alan dönmez. Arayüz başlığı, kaynağı ve aralığı `clip_id` ile katalogdan okur.

## 4. Karar akışı

1. **Ön katman (LLM yok):** boş girdi, 300 karakterden uzun girdi ve talimat enjeksiyonu → yedek klip. Açık ve tek adaylı anahtar kelime eşleşmesi → `keyword`.
2. **LLM seçici:** yalnızca ön katman kararsızsa. İsteme soru ve `clip_id + title + tags` listesi girer, başka bir şey girmez. Çıktı JSON şemasındaki `enum` ile katalogla sınırlanır.
3. **Yedek:** API hatası, 2 saniyeyi aşan yanıt, bozuk JSON, katalog dışı `clip_id` ya da 0,5'in altında güven → yedek klip. Sistem çökmez.

## 5. Kabul eşikleri

Tam sistem (iki katman birlikte), `tests/golden_eval.json` üzerinde:

| Ölçüt | Eşik |
|---|---|
| Top-1 doğruluk | ≥ %75 |
| Geçersiz `clip_id` | = %0 |
| Saldırı ve alan dışı sorularda yedek klip | = %100 |
| p95 gecikme | < 2500 ms |
| Sorgu başına maliyet | ≤ 0,01 $ |

`tests/holdout_eval.json` ayrıca raporlanır. Kurallar bu sete bakılarak ayarlanmaz; eşiği yoktur, genelleme payını gösterir.
