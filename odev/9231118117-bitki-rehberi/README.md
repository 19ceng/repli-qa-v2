# Bitki Rehberi

## Kurulum
```bash
python -m http.server 8000
python -m unittest tests/test_router.py -v
python src/evaluate.py
```

Tarayıcıda `http://localhost:8000/odev/9231118117-bitki-rehberi/src/` açılır. Bu kök sunum yolu, uygulamanın `../catalog.json` kataloğunu yüklemesini sağlar. Demo video linki teslimden önce eklenecek.

## Vercel yayını
Vercel projesinde **Root Directory** olarak `odev/9231118117-bitki-rehberi` seçilir. `OPENROUTER_API_KEY` ve `OPENROUTER_MODEL` yalnızca Vercel Environment Variables alanına eklenir; `.env` dosyası commit edilmez.

## Damıtma
Epic Gardening'in kamuya açık iki uzun eğitim videosu zaman damgaları üzerinden incelendi. Sulama, sararma, ışık ve saksılama gibi anlar 10–60 saniye aralığına bölündü; bağlantılar indirilmeden YouTube embed olarak kullanılır. Teslimden önce 20 kesitin zaman aralığı elle yeniden oynatılarak kontrol edilmelidir.

## Regresyon
Her değişiklikten önce `python -m unittest tests/test_router.py -v`, ardından `python src/evaluate.py` çalıştırılır. Git geçmişinde test commit'i uygulama commit'inden önce tutulur.

## AI Ajan Beyanı
- Kodlama ajanı katalog şeması, test iskeleti ve arayüzün ilk sürümünde kullanıldı.
- Ajanın ilk GitHub fetch denemesi ortam ağ kısıtı nedeniyle başarısız oldu.
- Bu durumu `git fetch v2` komutunun bağlantı hatasıyla fark ettim; çalışma alanı yerel fork şablonundan izole edildi.
- Testlerin gerçekten çalıştığını `python -m unittest tests/test_router.py -v` ile kontrol ettim.
