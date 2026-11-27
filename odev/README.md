# `odev/` — Öğrenci Teslim Dizini

Her öğrenci (veya en fazla 3 kişilik takım) **yalnızca kendi klasörü** içinde çalışır ve `main` dalına Pull Request açar.

## Klasör Adı Kuralı (Zorunlu)

```text
odev/<ogrenci-no>-<kod-adi>/
```

- **Regex:** `^[0-9]{6,}-[a-z0-9-]+$`
- **Örnekler:**
  - `odev/220101042-hackertubes/`
  - `odev/220101099-sql-dedektif/`
  - `odev/230101015-git-acil-servis/`
  - `odev/220101077-satranc-tuzak/`

## Sıra Dışı Alan İlhamları

Standart bir "FAQ botu" yapmak yerine, kısa video/ses klipleri + eğlenceli bekleme döngüsünün gerçekten parladığı **sıra dışı bir eğitsel alan** seçin:
- **[HackerTubes](https://hackertubes.com) tarzı Siber Güvenlik & Etik Hacking Klip Rehberi:** Öğrenci "SQL injection nedir?" veya "XSS nasıl önlenir?" dediğinde en mantıklı kısa savunma klibini oynatan System-1 router.
- **Git Felaket Kurtarma Acil Servisi:** "Yanlışlıkla `git reset --hard` attım!" → panik bekleme döngüsü → doğru kurtarma klibi.
- **İstatistik & Power Analizi Koçu (`xtatistix` tarzı):** Hipotez cümlesinden en mantıklı testi seçen sesli/videolu klip rehberi.
- **Müzik Teorisi / Satranç Açılış Tuzakları / Astronomi / Tıbbi Triyaj / YZM301 Test Teknikleri**.

## Zorunlu Dosyalar (CI Otomatik Kontrol Eder)

1. `SPEC.md` — Sıra dışı alan, kesin JSON sözleşmesi (`clip_id`, `category`, `confidence`, `reason`, `fallback`), kabul eşiği.
2. `README.md` — En fazla 3 komutla kurulum, 60–90 sn demo video linki, **AI Ajan Beyanı**.
3. `.env.example` — Gerçek API anahtarı olmadan ortam değişkeni şablonu.
4. `tests/golden_eval.json` — En az **25 soru** (`normal`, `boundary`, `adversarial`, `repeat`).
5. `eval_report.md` — Ölçülmüş Top-1/kategori doğruluğu (%), p95 gecikme (ms) ve hata analizi.
6. Kaynak kod (`src/`, `index.html`, `eval.py` vb.) + birim testleri.

Referans şablon için [`000000000-hackertubes-ornek/`](000000000-hackertubes-ornek/) klasörünü inceleyin.
