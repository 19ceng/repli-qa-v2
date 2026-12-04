# İlk Yardım Video Klip Rehberi · `241478003-ilk-yardim`

- **Canlı Demo (Vercel):** https://ilk-yardim.vercel.app
- **İlke:** *"Üretme, Seç!"* — Sistem soru anında hiçbir metin, ses, video veya avatar üretmez; yalnızca önceden doğrulanmış `catalog.json` içinden tek bir YouTube eğitim klibini (10–60 sn) seçer ve YouTube IFrame Player API ile tam aralığında oynatır.

## Kurulum (3 Komut)
```powershell
Copy-Item .env.example .env   # GEMINI_API_KEY değerini ekleyin
python -m pytest -q tests
python src/router.py "Bebek nefes alamıyor ne yapmalıyım?"
```

## Katalog Damıtma Süreci
Katalogdaki 20 ilk yardım konusu + 1 fallback (`FALLBACK_112`) klibi Türk Kızılay, Türk Kızılay Akademi, T.C. Çalışma ve Sosyal Güvenlik Bakanlığı (AEP), T.C. İçişleri Bakanlığı Kamu Spotu, PERPA TV İlkimsin İlk Yardım ve Sağlık (`@Saglikcevaptv`) kanallarından seçildi. Başlangıç/bitiş saniye aralıkları kodlama ajanı tarafından önerildi; ardından **21 klibin 21'i öğrenci tarafından YouTube'da tek tek izlenerek doğrulandı**. İlk doğrulamada **8 klibin** aralığı düzeltildi, canlı site denemesinde ise `BURUN_KANAMASI_01` klibinin bitişi `36 → 30` olarak güncellendi. Tüm klipler `oEmbed` onaylıdır ve YouTube videoları asla indirilmez.

## Regresyon ve TDD Yöntemi
- **Pre-commit kancası:** [hooks/pre-commit](hooks/pre-commit) her commit öncesi `python -m pytest odev/241478003-ilk-yardim/tests -q` çalıştırır; test başarısız olursa commit'i engeller.
- **Windows kurulumu:**
  ```powershell
  Copy-Item odev\241478003-ilk-yardim\hooks\pre-commit .git\hooks\pre-commit -Force
  ```
- **TDD Dürüstlük Notu ([NOTES_TDD.md](NOTES_TDD.md)):** `test_empty_input_skips_llm` testi `9225a49` commit'inde kırmızı değildi; boş girdi kontrolü Kod Morgu'dan uyarlanan `router.py`'de zaten vardı. Bu durum eski commit'lere geçip `pytest` çalıştırılarak fark edildi. Telafi olarak 500 karakter sınırı davranışı (`a015f63` kırmızı → `ca16446` yeşil) ve canlıda yakalanan bebek tıkanması hatası (`26f8dc7` kırmızı → `7056f49` yeşil) gerçek kırmızı→yeşil döngüleriyle eklendi.

## AI Ajan Beyanı
<!-- Öğrenci yazacak -->
