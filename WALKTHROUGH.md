# WALKTHROUGH — Adım Adım `repli-qa` Teslim Rehberi

Bu rehber, bir öğrencinin sıfırdan PR açıp CI/CD kapısından geçmesine kadar tüm adımları özetler.

## 1. Repoyu Klonla ve Dal (Branch) Aç
```bash
git clone https://github.com/seyyah/repli-qa.git
cd repli-qa
git checkout -b odev/220101042-hackertubes
```
*(Fork üzerinden çalışıyorsan kendi fork'unu klonlayıp `seyyah/repli-qa` `main` dalına PR açabilirsin.)*

## 2. Kendi Klasörünü Oluştur
Klasör adın `<ogrenci-no>-<kod-adi>` biçiminde olmalıdır (yalnızca küçük harf, rakam ve tire):
```bash
mkdir -p odev/220101042-hackertubes/tests
```
Başlangıç için referans örneği kopyalayabilirsin:
```bash
cp -r odev/000000000-hackertubes-ornek/* odev/220101042-hackertubes/
```

## 3. Zorunlu Dosyaları Doldur
Klasöründe en az şu dosyalar bulunmalıdır:
- `SPEC.md` — Seçtiğin sıra dışı alan, JSON çıktı sözleşmesi, kabul eşiği.
- `README.md` — En fazla 3 komutla kurulum, demo video linki, **AI Ajan Beyanı**.
- `.env.example` — Gerekli ortam değişkenleri (gerçek anahtar **olmadan**).
- `tests/golden_eval.json` — En az 25 soru (`normal`, `boundary`, `adversarial`, `repeat`).
- `eval_report.md` — Doğruluk (%), kategori (%), p95 gecikme (ms) ve hata dökümü.
- Uygulama ve test kodların (`src/`, `index.html`, `eval.py` vb.).

## 4. PR Açmadan Önce Yerelde CI Kontrolünü Çalıştır
```bash
python3 .github/scripts/evaluate_pr.py --dir odev/220101042-hackertubes
```
Bu komut, GitHub Actions'ın PR'ına vereceği deterministik puanı ve varsa eksiklerini anında gösterir.

## 5. Commit, Push ve Pull Request
```bash
git add odev/220101042-hackertubes
git commit -m "feat(odev): 220101042-hackertubes ilk surum"
git push -u origin odev/220101042-hackertubes
```
GitHub üzerinden `seyyah/repli-qa` `main` dalına Pull Request aç. Birkaç saniye içinde bot PR altına ayrıntılı geri bildirim yorumunu bırakacaktır!
