# HackerTubes · `repli-qa` Referans Şablonu

> Bu klasör (`000000000-hackertubes-ornek`), CI/CD doğrulama kapısının beklediği dosya yapısını göstermek için hazırlanmış referans örnektir. Liderlik tablosunda hariç tutulur.

## Kurulum (3 Komut)
```bash
cp .env.example .env
python3 src/router.py "SQL injection nasıl engellenir?"
python3 ../../.github/scripts/evaluate_pr.py --dir .
```

## Demo Video
- Demo video linki: *(Öğrenci tesliminde 60–90 sn video linki buraya eklenir)*

## AI Ajan Beyanı
- **Kullanılan araçlar:** Referans şablon oluşturulurken kodlama ajanı kullanıldı.
- **Yakalanan / düzeltilen hatalar:**
  1. Ajanın önerdiği serbest metin JSON ayrıştırması yerine sıkı katalog ID doğrulaması eklendi.
  2. Prompt injection sorularının normal kategoriye düşmesi engellenerek deterministik güvenlik ön-filtresi eklendi.
  3. `.env` dosyasının yanlışlıkla commit edilmesini önlemek için yalnızca `.env.example` bırakıldı.
