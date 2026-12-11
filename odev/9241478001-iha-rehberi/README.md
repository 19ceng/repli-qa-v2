# İHA Rehberi (`9241478001-iha-rehberi`)

**Canlı:** https://iha-rehberi.vercel.app · **Demo video:** https://iha-rehberi.vercel.app/demo.mp4

Drone ve İHA sorularına cevap **üretmez**; 50 kayıtlık katalogdan doğru video parçasını **seçer** ve tam aralığında oynatır.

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

Ölçüm 49 kayıtlık katalogla yapıldı; `IHA_PARCALARI` klibi sonradan eklendi.

## Katalog nasıl damıtıldı?
Konu başına Türkçe videolar `yt-dlp` ile arandı, altyazıları `youtube-transcript-api` ile zaman damgalı olarak indirildi. Altyazılar baştan sona okunup tek bir soruya cevap veren 10-60 saniyelik bölümler seçildi; başlangıç ve bitiş, cümlelerin altyazıdaki saniyelerine oturtuldu. Seçimler `araclar/damit.py` içindedir, betik bunlardan `catalog.json` üretir. YouTube kaynaklı 49 kaydın 4'ü (STALL, ELEVATOR, PUSULA_KALIBRASYON, FALLBACK_01) sitede oynatılarak kontrol edildi; kalan 45'in sınırı yalnızca altyazıya dayanır. Altyazıların çoğu YouTube'un otomatik altyazısı olduğu için `transcript` alanlarında yazım hataları vardır; bu alan seçimde kullanılmaz.

## Kendi kliplerimiz (Remotion)
İki soruda YouTube yerine Remotion ile kodlanmış kendi videomuz oynar. İkisi de önceden üretildi, soru anında bir şey üretilmez.

| Soru | Video | İçerik |
|---|---|---|
| "İHA'nın parçaları neler?" | `klipler/iha-parcalari.mp4` (59 sn) | iFixit tarzı söküm: 3B İHA'nın 11 parçası tek tek ayrılır ve anlatılır |
| "Stall nedir?" | `klipler/stall.mp4` (25 sn) | Kanat çevresindeki hava akışı; kopma girdapları ve kaldırma eğrisi temsilîdir |

3B model gerçek bir İHA'nın ölçülü çizimi değil, temsilîdir. Kaynak kod `remotion/` klasöründe:
```bash
cd remotion && npm install && npm run uret:parcalar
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
