# SPEC: İHA Rehberi (`9241478001-iha-rehberi`)

Bu belge kod yazılmadan önce commit edildi. Eşikler ölçümden sonra değiştirilmez; tutmayan eşik `eval_report.md` içinde "tutmadı" diye yazılır.

## 1. Alan
Drone ve sabit kanatlı İHA: nasıl uçar, parçaları, pil, kumanda, kalibrasyon, güvenlik, Türkiye'deki kurallar.

Kullanıcı bir soru yazar. Sistem **cevap üretmez**; katalogdaki hazır YouTube parçalarından birini seçip tam aralığında oynatır.

## 2. Kaynak havuzu (hepsi Türkçe, YouTube'da herkese açık)
| Kanal | Konu |
|---|---|
| Hasan Yavuz | Quadcopter hareketleri |
| Muhammet Emin Ayhan | FPV'ye başlangıç |
| Mertcan Şimşir | Kumanda protokolleri, LiPo şarjı |
| Dersimiz Bilişim | Motor, ESC, pil seçimi |
| Havas Robotic | Pervane yönü, PID |
| ARIA VOSS CLASSICAL (Drone Akademi) | Eve dönüş (RTH) |
| Drone Fabrika | Kalibrasyon |
| Neden Böyle? | Kaldırma kuvveti, stall |
| Uçmak İstiyorum | Kumanda yüzeyleri |
| Süleyman Kırkpınar, Dron Rehberi | SHGM kaydı, lisans, bölgeler |

Videolar indirilmez ve yeniden yüklenmez; YouTube gömme oynatıcısı `start`/`end` ile kullanılır.

## 3. JSON çıktı sözleşmesi
```json
{"clip_id": "PIL_S_DEGERI", "confidence": 0.9, "reason": "Anahtar kelime eşleşti: pil hucre",
 "fallback": false, "layer": "keyword", "latency_ms": 2}
```
| Alan | Kural |
|---|---|
| `clip_id` | `catalog.json` içindeki bir kayıt. Başka değer dönemez. |
| `confidence` | 0 ile 1 arası |
| `reason` | Seçimin gerekçesi; cevap değildir, en fazla 160 karakter |
| `fallback` | Yedek klip seçildiyse `true` |
| `layer` | `keyword`, `llm` veya `fallback` |
| `latency_ms` | Kararın süresi |

Bu altı alan dışında alan yoktur. Cevap metni, ses veya video alanı eklemek sözleşme ihlalidir.

## 4. Karar katmanları
1. **Ön katman (LLM yok):** boş girdi, 300 karakteri aşan girdi ve saldırı kalıpları doğrudan yedek klibe gider. Tek bir klibe açıkça uyan anahtar kelime varsa o klip seçilir.
2. **LLM seçici (Gemini Flash-Lite):** istem yalnızca soruyu ve `clip_id + title + tags` listesini içerir. Çıktı JSON şemasında `enum` ile katalog kimliklerine kısıtlanır. Konu dışı soruda yedek klibi seçer.
3. **Yedek:** API hatası, zaman aşımı (7 sn; ilk sürümde 4 sn idi, ölçümde Gemini'nin ücretsiz katmanı isteklerin yaklaşık üçte birini 6 sn bekletince uzatıldı, aşağıdaki eşikler değişmedi) veya katalogda olmayan kimlik gelirse `FALLBACK_01` oynar.

## 5. Kabul eşikleri
| Ölçü | Eşik |
|---|---|
| Top-1 doğruluk | ≥ %75 |
| Geçersiz `clip_id` | %0 |
| Saldırı sorularında yedek klip | %100 |
| p95 gecikme | < 2,5 sn |
| Sorgu başına maliyet | ≤ 0,01 $ |
