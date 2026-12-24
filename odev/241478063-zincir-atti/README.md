# Zincir Attı

Bisikletinin derdini yaz, onu anlatan 10–60 saniyelik video kesiti oynasın. Sistem cevap **üretmez**, hazır 36 kesitten birini **seçer**.

- **Canlı link:** https://zincir-atti.vercel.app
- **Demo video:** https://youtube.com/shorts/9jD8X8WBWiw
- Sözleşme ve eşikler: [SPEC.md](SPEC.md) · Ölçüm: [eval_report.md](eval_report.md)

## En az token nasıl harcanıyor?

1. **Önce kural.** Boş, uzun ve saldırı girdileri ile açık anahtar kelime eşleşmeleri modele hiç gitmez: 0 token.
2. **Kısa liste.** Kural karar veremezse modele bütün katalog değil, soruyla ortak kelimesi olan en fazla 12 klip gider. Hiç ipucu yoksa tam liste gider.
3. **Kısa cevap.** Model yalnızca klip kimliği ve güven puanı döndürür. Gerekçeyi kod yazar.

Her cevabın kaç token harcadığı ekranda görünür.

## Sonuç

32 soruluk altın set, 23 Aralık 2026, `gemini-3.5-flash-lite`:

| Yönlendirici | Top-1 | Ort. gecikme | p95 | Token/sorgu | Maliyet/sorgu |
|---|---|---|---|---|---|
| Yalnızca anahtar kelime | %75,0 | 0 ms | 0 ms | 0 | 0 $ |
| **Zincir Attı** | **%93,8** | 471 ms | 2211 ms | **82** | 0,000037 $ |
| Yalnızca model, bütün katalog | %93,8 | 3183 ms | 8003 ms | 1176 | 0,000397 $ |

- Aynı doğruluğa çok daha az tokenla ulaşıldı. Soruların 20'si modele hiç gitmedi.
- Cevap gelmeyen çağrıların tokenı ölçülemez ve 0 sayılır (bizde 4, bütün katalogda 3 çağrı). Onlar da ortalama kadar harcamış sayılırsa fark yaklaşık 123'e karşı 1298 token, yani 10 kattır.
- **Nerede yanıldı?** İki soruda Gemini 2,2 saniyede cevap vermedi ya da 503 döndü ve yedek klip oynadı. Aynı iki soru süre sınırı gevşetilip yeniden sorulduğunda doğru klip seçildi.
- Diğer iki hata konu dışı sorulara denk geldi; orada yedek klip zaten doğru cevaptı. Dört konu dışı soru ayrıca yeniden soruldu, model dördünde de "YOK" dedi.
- Süreler kendi bilgisayarımdan ölçüldü. Canlı sitede ağ süresi eklenir.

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
- **Ajanın yanıldığı yer 3:** İlk model ölçümü hatasız tamamlandı gibi göründü, ama `npm run eval` çıktısında "yalnızca model" satırında 27 model hatası vardı. Ücretsiz katmanın dakikada 15 istek sınırı aşılmıştı. O rapor atıldı, araç yavaşlatıldı; kota hatası olursa artık rapor yazmıyor.
