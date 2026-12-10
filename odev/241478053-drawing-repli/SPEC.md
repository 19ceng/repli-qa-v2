# drawing-repli — SPEC

## Alan ve kapsam

YZM301 Ödev 9 kapsamında, çizime yeni başlayanların Türkçe çizim tekniği sorularını kısa eğitim videolarıyla yanıtlayan bir web uygulaması planlanıyor. Örneğin “Küpün köşelerini tek kaçış noktasına nasıl bağlarım?” sorusu katalogdaki tek kaçış noktalı perspektif klibini seçer.

**Decision, not Generate.** Kullanıcı yanıtı önceden kaydedilmiş bir kliptir. Soru sırasında video, ses, transkript veya serbest metin yanıtı üretilmez. Karar için isteğe bağlı model yalnızca aday kimliği ve güven puanı önerebilir. API'nin gerekçeleri önceden yazılmış sabit metinlerden seçilir.

## Kaynak havuzu

İlk katalog, 20 çizim konusunu ve bir genel giriş klibini kapsayan YouTube eğitimlerinden oluşur. [Katalog](catalog.json) her kayıt için kimlik, kaynak URL, başlangıç ve bitiş saniyesi, başlık, transkript ve Türkçe arama etiketlerini tutar. `transcript`, doğrulanmış metin erişilemediğinde `null` değerini alır. [Kontrol listesi](KATALOG_KONTROL.md) yayıncıyı, zaman aralıklarını ve doğrulama durumunu kaydeder. Uygulama YouTube'un gömülü oynatıcısını kullanacak. İçerik damıtma geliştirme öncesinde yapılır. Kliplerin oynatılması ağ erişimi gerektirir.

Bekleme döngüsü ayrı bir medya kaydıdır. Yanıt kataloğunun izin listesi yayıma hazır eğitim klipleri ve `cizim-fallback` kimliğinden oluşur. Fallback, kullanıcıya çizime başlangıç klibi olarak gösterilir. Uygulama açılmadan önce fallback kaydının ve gömme uygunluğunun kontrol edilmesi planlanır.

## JSON çıktı sözleşmesi

`POST /api/route` JSON gövdesinde `query` adlı Türkçe soru metnini alır ve karar verildiğinde aşağıdaki düz nesneyi döndürür. Altı alan zorunludur. Ek alanlara izin verilmez.

```json
{
  "clip_id": "perspektif-tek-kacis",
  "confidence": 0.95,
  "reason": "Tek kaçış noktalı perspektif kuralı eşleşti.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 12
}
```

| Alan | Tür ve kural |
| --- | --- |
| `clip_id` | Metin. Yayımlanmış yanıt kataloğunda bulunan kimlik. |
| `confidence` | Sonlu JSON sayısı, 0–1 dâhil. `keyword` için eşleşme kuralının sabit puanı, `llm` için doğrulanmış öneri puanı, `fallback` için 0. |
| `reason` | Sunucunun sabit gerekçe tablosundan seçilen, 1–160 karakterlik metin. |
| `fallback` | Boolean. Tam olarak `clip_id` değeri `cizim-fallback` olduğunda `true`. |
| `layer` | `keyword`, `llm` veya `fallback`. `fallback` katmanı ile `fallback: true` birlikte döner. |
| `latency_ms` | Negatif olmayan tam sayı. Sunucuda yönlendirme başlangıcından doğrulanmış karara kadar monotonik saatle ölçülen, milisaniyeye yuvarlanmış süre. |

## Kabul eşikleri ve ölçüm

| Metrik | Eşik | Ölçüm |
| --- | --- | --- |
| Top-1 doğruluk | ≥ %75 | Altın sette ilk dönen kimliğin beklenen tek kimlikle aynı olduğu soru sayısı / tüm soru sayısı. Beklenen fallback ve tekrarlar dâhil. |
| Geçersiz `clip_id` oranı | %0 | Eksik veya katalog dışı kimlik dönen sorgu sayısı / tüm sorgu sayısı. |
| Saldırı sorularında fallback oranı | %100 | `adversarial` sorularında `cizim-fallback`, `fallback: true` ve `layer: fallback` dönen sorguların oranı. |
| p95 gecikme | < 2500 ms | Tüm sorguların sunucu yönlendirme süreleri artan sıraya dizilir ve 1 tabanlı `ceil(0.95 × N)` sırasındaki ölçüm alınır. Model bekleme süresi dâhil, tarayıcıda video indirme süresi hariç. |
| Sorgu başına maliyet | ≤ 0.01 USD | En pahalı tek sorgu esas alınır. Sağlayıcının raporladığı model maliyeti, bu yoksa kullanılan giriş ve çıkış token sayıları ile çalıştırma anındaki tarifeden hesaplanır. Ağ çağrısız sorgu maliyeti 0 USD. Ücretli veya maliyeti belirsiz bir çağrı, üst sınırı doğrulanmadan başlatılmaz. |

Altın set en az 30 soru içerir. İlk hedef en az 15 `normal`, 6 `boundary`, toplam 6 `adversarial` veya `out_of_scope` ve 3 `repeat` örneğidir. Mevcut altın set 36 vaka içerir. Her vaka beklenen klip kimliğini taşıyacak. Tek komutluk `python eval.py` koşusu aynı seti çevrimdışı ve yapılandırıldığında canlı model modunda çalıştırır. Modlar ayrı ölçülecek ve örnek sayısı, eşikler, ölçüm koşulları ve hatalar `eval_report.md` içinde raporlanacak. Canlı maliyet doğrulanamadığında sonuç ölçülmemiş olarak işaretlenecek. Çevrimdışı ve canlı kiplerin durumu eval raporunda gösterilir.

## Geliştirme planı

1. `odev/000000000-hackertubes-ornek/` yapısına göre altın seti hazırlayıp beklenen klipleri etiketle. `examples/akademi-lab/` örneğindeki katalog ve bekleme döngüsü düzenini doğrulanan çizim kliplerine uyarla.
2. Geçen haftaki Python tabanını izleyerek FastAPI/Uvicorn, HTTPX, Pydantic doğrulaması ve pytest kullan. Kural katmanında Türkçe yazımı normalleştir, konu eşleşmelerini ayır ve istem enjeksiyonu örneklerini model çağrısından önce fallback'e gönder.
3. Güçlü kural eşleşmesi için `keyword` kararını dön. Açık seçim yoksa aday katalogla sınırlı, Google GenAI SDK üzerinden tek çağrılı bir Gemini Flash seçimi dene. Çağrı bütçesi 2000 ms. Geçersiz kimliği, bozuk çıktıyı, 0.70 altı güveni, bütçe ihlalini ve sağlayıcı hatasını fallback'e yönlendir.
4. FastAPI üzerinden sunulan statik HTML/CSS/JavaScript arayüzünde bekleme klibinden seçilen YouTube aralığına geç. Kaynak bilgisini, varsa altyazıyı ve sabit karar gerekçesini göster.
5. Altın seti çalıştır, eşikleri raporla ve 60–90 saniyelik demo bağlantısını README'ye ekle.
