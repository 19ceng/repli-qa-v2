# İHA Rehberi (`9241478001-iha-rehberi`)

**Canlı:** https://iha-rehberi.vercel.app · **Demo video:** https://iha-rehberi.vercel.app/demo.mp4

Drone ve İHA sorularına cevap **üretmez**; 49 kayıtlık katalogdan doğru YouTube parçasını **seçer** ve tam aralığında oynatır.

- Sözleşme ve eşikler: [SPEC.md](SPEC.md)
- Ölçüm sonuçları: [eval_report.md](eval_report.md)

## Kurulum (Node 22+, paket kurmak gerekmez)
```bash
npm test                                  # birim testleri
GEMINI_API_KEY=... npm run dev            # http://localhost:3000
GEMINI_API_KEY=... npm run eval           # altın set, eval_report.md yazar
```

## Nasıl karar veriyor?
| Katman | Dosya | Ne yapar |
|---|---|---|
| Ön katman | `src/router.js` | Boş, uzun ve saldırı girdilerini yedek klibe yollar; tek klibe uyan anahtar kelimeyi LLM'siz çözer |
| Gemini seçici | `src/gemini.js` | Soruyu ve `clip_id + başlık + etiket` listesini görür; şemadaki enum dışında kimlik seçemez |
| Yedek | `src/router.js` | Hata, 7 sn aşımı veya geçersiz kimlikte `FALLBACK_01` oynar |

Gemini'den yalnızca `clip_id` ve `confidence` istenir. Ekrandaki "Neden bu klip?" satırını bile o yazmaz; satır katalogdaki başlıktan kurulur. Ücretsiz Gemini dakikada 15 istekle sınırlı ve arada bir takılıyor; bu yüzden yanıt gelene kadar 0,9 saniye arayla kotası ayrı ikinci modele ve yeniden ilkine de sorulur; ilk gelen yanıt kullanılır.

## Ölçümde ne gördük?
Tutmayan tek eşik p95 gecikme. Neden, Gemini'nin ücretsiz katmanı: düşük hızda bile isteklerin yaklaşık üçte birini 6 saniye kadar bekletti. İlk sürümde (4 sn sınır, tek model) bu sorular yedeğe düşüyordu ve Top-1 %87-93 arasında oynuyordu. Sınır 7 saniyeye çıkarılıp ikinci model eklenince Top-1 %100 oldu; son iki ölçümde p95 4,8 ve 2,7 sn çıktı. Yani doğruluk için hızdan verildi.

## Katalog nasıl damıtıldı?
Konu başına Türkçe videolar `yt-dlp` ile arandı, altyazıları `youtube-transcript-api` ile zaman damgalı olarak indirildi. Altyazılar baştan sona okunup tek bir soruya cevap veren 10-60 saniyelik bölümler seçildi; başlangıç ve bitiş, cümlelerin altyazıdaki saniyelerine oturtuldu. Seçimler `araclar/damit.py` içindedir, betik bunlardan `catalog.json` üretir. 49 kaydın 4'ü (STALL, ELEVATOR, PUSULA_KALIBRASYON, FALLBACK_01) sitede oynatılarak kontrol edildi; kalan 45'in sınırı yalnızca altyazıya dayanır. Altyazıların çoğu YouTube'un otomatik altyazısı olduğu için `transcript` alanlarında yazım hataları vardır; bu alan seçimde kullanılmaz.

## Kendi klibimiz (Remotion)
"Stall nedir?" sorusunda YouTube yerine `klipler/stall.mp4` oynar: 25 saniyelik, Remotion ile kodlanmış animasyon. Önceden üretildi, soru anında bir şey üretilmez. Havanın hareketi Joukowski kanadı çevresindeki akıştan hesaplanır; kopma girdapları ve kaldırma eğrisi temsilîdir. Kaynağı `remotion/` klasöründe:
```bash
cd remotion && npm install && npm run uret
```

## Regresyon: her commit'ten önce yeşil test
`araclar/hooks/pre-commit` kancası `npm test` çalıştırır, kırmızıysa commit'i durdurur. Açmak için:
```bash
git config core.hooksPath odev/9241478001-iha-rehberi/araclar/hooks
```
TDD'nin kırmızı testleri `todo` işaretiyle commit edildi: `git log` içinde başarısız oldukları görülür ama takımı kırmızıya düşürmezler. Sonraki "yeşil" commit kodu ekler ve işareti kaldırır.

## AI ajan beyanı
- Kodu, testleri, katalog seçimini ve bu belgeyi Claude Code ile yaptım; konuyu ve planı ben onayladım.
- **"Doğru" görünüp doğru olmayan durum:** İlk ölçümde Q26 (trafik cezası, beklenen: yedek klip) doğru sayıldı. Oysa Gemini yanıt vermemiş, soru zaman aşımından yedeğe düşmüştü. `npm run eval` çıktısındaki 4001 ms'den anlaşıldı. Bu yüzden rapora zaman aşımı sayısı eklendi.
- **Takılan test:** Zaman aşımı testi hiç bitmeyen bir söz (promise) kullandığı için `npm test` asılı kaldı; 400 ms geç gelen yanıtla değiştirildi. Testin beklentisi değişmedi.
