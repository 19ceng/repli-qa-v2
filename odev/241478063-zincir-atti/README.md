# Zincir Attı

Bisikletinin derdini yaz, onu anlatan 10–60 saniyelik video kesiti oynasın. Sistem cevap **üretmez**, hazır 36 kesitten birini **seçer**.

- **Canlı link:** yayınlanınca eklenecek
- **Demo video:** çekilince eklenecek
- Sözleşme ve eşikler: [SPEC.md](SPEC.md) · Ölçüm: [eval_report.md](eval_report.md)

## En az token nasıl harcanıyor?

1. **Önce kural.** Boş, uzun ve saldırı girdileri ile açık anahtar kelime eşleşmeleri modele hiç gitmez: 0 token.
2. **Kısa liste.** Kural karar veremezse modele bütün katalog değil, soruyla ortak kelimesi olan en fazla 12 klip gider. Hiç ipucu yoksa tam liste gider.
3. **Kısa cevap.** Model yalnızca klip kimliği ve güven puanı döndürür. Gerekçeyi kod yazar.

Her cevabın kaç token harcadığı ekranda görünür.

## Kurulum

Node.js 22 veya üstü yeterli, paket kurulumu yok.

```bash
cp .env.example .env.local   # GEMINI_API_KEY değerini yaz (boşsa yalnızca kurallar çalışır)
npm run dev                  # http://localhost:4190
npm run eval                 # altın seti ölçer, eval_report.md yazar
```

## Katalog nasıl damıtıldı?

YouTube'da yalnızca Creative Commons lisanslı Türkçe bisiklet videoları arandı ve 74 aday bulundu. Altyazılar `yt-dlp` ile alındı, videolar indirilmedi. Tamir anlatan videoların zaman damgalı altyazıları okunarak 15 videodan 36 kesit ve 1 yedek klip seçildi. [`tools/damit.py`](tools/damit.py) seçilen aralıkların konuşma metnini altyazıdan keser. Aralıkların 37'si de altyazıdan okunarak seçildi. 37'sinin de gömülü oynatıcıda doğru saniyede başladığı otomatik ölçüldü. Altyazıların çoğu YouTube'un otomatik altyazısıdır, `transcript` alanında yazım hataları vardır.

## Testler ve regresyon

`npm test` bütün takımı çalıştırır. [`hooks/pre-commit`](hooks/pre-commit) kancası, takım kırmızıysa commit'i durdurur. Kanca klonda bir kez açılır:

```bash
git config core.hooksPath odev/241478063-zincir-atti/hooks
```

**TDD sırası:** Önce `test(kırmızı)`, sonra `feat` commit'i gelir. Kırmızı testler `todo` işaretiyle eklendi: test gerçekten başarısızdır ama takımı düşürmez. Kod yazılınca işaret kaldırılır. "Üretim yasağı" testi ise eklendiğinde zaten geçiyordu, çünkü cevap nesnesi baştan sabit alanlarla kurulmuştu.

## Sınırlar

- Altın seti ve kuralları aynı taraf yazdı. Gerçek kullanıcıların sorularında doğruluk daha düşük olabilir.
- Anahtar kelime katmanı cümleyi anlamaz; içinde doğru kelimeler geçen ama başka bir şey soran cümlede yanılabilir.
- Video sahibi videoyu kaldırırsa klip oynamaz.
- Geçen haftaki konu (Hata Falı) metin seslendirdiği için bırakıldı, bu ödev sıfırdan yazıldı.

## AI Ajan Beyanı

- **Nerede kullanıldı:** Claude Code; SPEC, katalog, kod, test ve bu README'nin yazımında kullanıldı.
- **Ajanın yanıldığı yer 1:** Aday daraltma yazıldığında `npm test` 3 testin kırmızı olduğunu gösterdi. "Var" ve "bisiklet" gibi genel kelimeler listeyi yanlış daraltıyordu. Kod düzeltildi.
- **Ajanın yanıldığı yer 2:** Aynı çalıştırmada bir testin kendisi hatalıydı: sahte model, listede olmayan bir klibi seçiyordu. Sahte model düzeltildi, beklenti değişmedi. Değişiklik commit mesajında yazılı.
