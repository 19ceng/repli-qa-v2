# Satranç Sahne — Açılışlar, Tuzaklar ve Kurallar (`241478079-satranc-tuzak`)

> **YZM301 · Ödev 9 · `repli-qa v2`: Üretme, Seç! ("Decision, not Generate")**  
> Kullanıcının satranç açılışları, açılış tuzakları, taktik motifler ve özel kurallar hakkındaki sorularına sıfırdan metin/ses/video **üretmeden**, 25 doğrulanmış Türkçe YouTube eğitim klibinden en uygun **10–60 sn** kesiti seçip tam aralığında oynatan JEV System One + LLM klip yönlendiricisi.

---

## Kurulum ve Çalıştırma (3 Komut)

`odev/241478079-satranc-tuzak/` klasörü içinde:

```bash
cp .env.example .env
npm start
# Tarayıcıda açın: http://127.0.0.1:3042
```

*(Opsiyonel: Aşama 2 LLM seçiciyi etkinleştirmek için `.env` içine ücretsiz `GEMINI_API_KEY` veya `OPENROUTER_API_KEY` yazın; `.env` dosyasını asla commit etmeyin.)*

---

## Test ve Eval Komutları

Repo kök dizininden:

```bash
# 1. Birim ve sözleşme testleri (8 test)
node --test odev/241478079-satranc-tuzak/tests/*.test.mjs

# 2. 28 soruluk Altın Eval + İki Yönlendirici Karşılaştırması + eval_report.md üretimi
python odev/241478079-satranc-tuzak/evaluate.py

# 3. CI/CD PR uyumluluk kontrolü
python .github/scripts/evaluate_pr.py --dir odev/241478079-satranc-tuzak
```

---

## Katalog Damıtma Süreci

Katalogdaki 25 klip (24 satranç eğitim kesiti + 1 güvenli fallback), Türkiye Satranç Federasyonu (TSF), T.C. Millî Eğitim Bakanlığı, Satranç TV, Chesscom Türkçe, Satranç Dünyam, Satranç İlkeleri, Satranç365, Özgün Satranç, Vezir Abi ve Sabo Satranç kanallarından derlendi. Aday videolar önce Python (`requests`) üzerinden YouTube `oEmbed` ve `ytInitialPlayerResponse` ile taranarak tamamının herkese açık ve gömmeye izinli (`playableInEmbed: true`) olduğu doğrulandı. Toplu altyazı çekimi sırasında `youtube-transcript-api` YouTube tarafından `IpBlocked` hız sınırına takıldığı için otomasyon durduruldu; bunun yerine kısa videolar (`36 sn` ve `59 sn`) tam uzunlukta, uzun ders videoları ise `10–60 sn` arası giriş/konu aralıklarıyla (`start_s`–`end_s`) 25 klibin tamamı elle kontrol edilerek [`catalog.json`](catalog.json) içine işlendi.

---

## Regresyon Testi Yöntemi

Geliştirme boyunca **Sommerville 8.2 TDD** disiplini uygulandı: önce karar motorunun 3 temel davranışı (katalog dışı `clip_id` fallback'i, boş/saldırı girdisinin LLM'e gitmeden elenmesi ve üretim yasağı sözleşmesi) için kırmızı testler commit edildi, ardından her davranışın kodlaması tamamlanıp tüm test takımı (`node --test tests/*.test.mjs`) yeşile döndükten sonra implementasyon commit'i atıldı. Arayüz, Vercel serverless API ve eval güncellemelerinden önce de her commit öncesi `node --test` çalıştırılarak regresyon kırılması engellendi.

---

## Eval Özeti

Detaylı çıktı için [`eval_report.md`](eval_report.md) dosyasına bakın:
- **Top-1 Doğruluk:** **%92.86** (26/28) — Kabul eşiği: `>= %75`
- **Geçersiz `clip_id`:** **%0.0** (0)
- **p95 Gecikme:** **3.48 ms** (Ortalama: **0.84 ms**) — Kabul eşiği: `< 2500 ms`
- **Sorgu Başına Maliyet:** **$0.000000** (API anahtarsız deterministik + güvenli fallback koşumunda ölçüldü; `.env` ile Gemini Flash veya OpenRouter `:free` açıldığında gerçek token ve maliyet otomatik raporlanır)

---

## AI Ajan Beyanı

1. **Ajanı hangi adımda kullandınız?**  
   - `SPEC.md`, 25 kliplik `catalog.json` şeması, 3 aşamalı yönlendirici (`src/preprocessing/`, `src/llm/`, `src/validator/`, `src/fallback/`, `src/router/`), TDD kırmızı-yeşil test dosyaları (`tests/*.test.mjs`), arayüz (`public/`), Vercel serverless uç noktaları (`api/`) ve `evaluate.py` dosyalarının oluşturulmasında Google Antigravity ajanı kullanıldı.
2. **Ajanın "bitti" veya "testler geçti" dediği ama gerçekte bitmemiş bir durum yaşadınız mı?**  
   - Evet: İlk olarak önceki haftanın siber güvenlik ve `git-001` içeren sentetik kliplerini Ödev 9'a taşımak yerine sıfırdan gerçek YouTube kesitli `satranc-tuzak` alanına geçilmesi gerekti. Ayrıca toplu YouTube altyazı çekimi `youtube-transcript-api` tarafında `IpBlocked` hatasıyla durduğunda ajan bunu gizlemeden raporladı; yerel HTTP sunucusunun sandbox içinde port bağlama testi ise ilk denemede bağlantı hatası verdi.
3. **Bunu kendi çalıştırdığınız hangi komutla fark ettiniz?**  
   - `python odev/241478079-satranc-tuzak/evaluate.py`, `node --test odev/241478079-satranc-tuzak/tests/*.test.mjs` ve `python .github/scripts/evaluate_pr.py --dir odev/241478079-satranc-tuzak` komutlarını doğrudan çalıştırarak API anahtarı olmadan `Q14` sınır sorusunun `fallback`'e düştüğünü, tüm birim testlerinin ve PR kapısının gerçek çıktılarla geçtiğini doğruladım.
