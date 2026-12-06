# Kumanda Kimde?

**Bu mahallede jeton konuşur.** Herkesin aynı yayını aynı saniyede izlediği ortak bir mahalle kanalı.

Bu proje, YZM301 dersinde ders sonunda hocamız Dr. Nurettin Şenyer ile yaptığımız görüşmede, Ödev 8 (repli-qa) ve
Ödev 9 (repli-qa v2) yerine bana özel olarak verildi. Bu yüzden klasörde repli-qa şablonundaki `SPEC.md` ve
`tests/golden_eval.json` dosyaları yoktur.

## Linkler

| | |
|---|---|
| Canlı site | https://bgelegen.github.io/kumanda-kimde |
| Tanıtım videosu | https://youtu.be/CBLcloljwNQ |
| Kaynak kodu ve geçmişi | https://github.com/bgelegen/kumanda-kimde |

## Ne yapıyor?

Giriş yapanlar jetonlarıyla ekranı, radyoyu, apartmanın pencerelerini, gökyüzünü ve 40'tan fazla alanı yönetir;
daha çok jeton atan öncekini "ezer". Giriş yapmayanlar her şeyi canlı izler. Kimse kendi yazısını, resmini ya da
videosunu koyamaz: yayına çıkan her şey hazır listelerden seçilir. Jetonlar satın alınmaz; her saat +1 enerji
dolar, hızlı soruları bilen +5 kazanır. Bütün alanlar ve kurallar [PROJE.md](PROJE.md) içinde.

![Masaüstü görünümü](docs/masaustu.png)

## Kurulum (en fazla 3 komut)

```bash
cd odev/241478052-kumanda-kimde
python3 -m http.server 8000
# http://localhost:8000 → sahte komşularla demo modu
```

Ortak ve canlı yayın için `firebase-config.example.js` dosyasını `firebase-config.js` adıyla kopyalayıp Firebase web
ayarlarını yazmak ve `firestore.rules` kurallarını Firebase konsolunda yayınlamak gerekir (ayrıntı: PROJE.md →
"Canlıya alma").

## Klasörde neler var?

| Dosya | İçerik |
|---|---|
| `index.html` | Sayfa, stiller ve içerik güvenlik politikası (CSP) |
| `app.js` | Uygulamanın tamamı: yayın hesabı, alanlar, çizimler, sesler, Firebase bağlantısı, demo modu |
| `firestore.rules` | Token hesabını sunucuda doğrulayan Firebase güvenlik kuralları |
| `firebase-config.example.js`, `.env.example` | Anahtarsız ayar şablonları |
| `PROJE.md` | Bütün alanların listesi, token kuralları, mimari ve canlıya alma adımları |

`firebase-config.js` bilerek klasöre konmadı: Firebase web anahtarı gizli değildir ve canlı sitede herkesin
tarayıcısına gider, ama CI botunun anahtar kalıbına uyduğu için PR'ı reddettirir.

## AI Ajan Beyanı

- Kodlama, tasarım ve testlerde Claude (Anthropic) kodlama ajanını kullandım. Fikri, alanları, metinlerin tonunu
  ve her sürümün kabulünü ben belirledim; siteyi her adımda kendim kullanıp test ettim.
- Ajan hızlı soruların "6 saatte bir" çalıştığını söylemişti; kullanırken +5 hakkının çok sık geldiğini ben fark
  ettim. Hak sabit saat dilimlerine göre yenileniyordu; kişi başı 6 saatlik bekleme olarak düzeltildi.
- Demo modunda testler geçiyordu, ama canlı sitede jeton attıktan 3–5 saniye sonra hamlenin göründüğünü ben fark
  ettim. Sebep, sunucu saatli kayıtların sunucu cevabı gelene kadar ekranda gösterilmemesiydi; hamle artık anında
  görünüyor.
- Sayfayı kaydırırken alttaki maskotun geri sıçradığını ben yakaladım. Sebep, saat farkının tek seferde
  düzeltilmesiydi; saat artık yavaş yavaş düzeltiliyor ve hiç geri gitmiyor.
- Arayüzde apartmanın en üstteki iki penceresinin çatıya kaydığını ve sıfırların ortasından çizgi geçtiğini
  (yazı tipi kaynaklı) ben fark ettim; ajan bunları düzeltti, ben ekranda kontrol ettim.
