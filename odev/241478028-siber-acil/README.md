# Siber Acil — Siber Güvenlik Acil Müdahale & Triyaj Klip Yönlendiricisi (`241478028-siber-acil`)

> **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test (`repli-qa-v2`)  
> **Öğrenci No & Kod Adı:** `241478028-siber-acil`  
> **Alan:** Siber güvenlik acil müdahale, phishing/dolandırıcılık radarı, ağ/hesap erişim triyajı ve acil yönlendirme akışı *(Git kapsam dışıdır; soru anında yeni içerik üretimi kesinlikle yasaktır)*.

**Siber Acil**, kullanıcı acil bir siber güvenlik sorusu sorduğunda (ör. şüpheli kargo SMS'i, MFA yorgunluğu, çerez çalınması, fidye yazılımı belirtisi, MiTM/Wireshark trafiği) bekleme döngüsünü başlatır ve iki aşamalı **JEV System One** karar motoruyla önceden doğrulanmış `catalog.json` havuzundaki **10–60 saniyelik** tek bir eğitim kesitini (`[start_s, end_s]`) oynatır. Ekranda orijinal kaynak bağlantısı (`source_url`), kısa **"Neden bu klip?"** gerekçesi (`reason`), karar katmanı (`keyword` | `llm` | `fallback`) ve gecikme (`latency_ms`) şeffaf biçimde gösterilir.

---

## Kurulum ve Çalıştırma (En Fazla 3 Komut)

`odev/241478028-siber-acil/` klasörü içinde harici Python paketi kurmadan doğrudan çalıştırabilirsiniz:

```bash
# 1) (Opsiyonel) Sunucu tarafı hafif LLM seçici için ortam şablonunu kopyalayın (anahtar olmadan da tam çalışır)
cp .env.example .env

# 2) Birim testlerini ve 30 soruluk Altın Eval koşucusunu çalıştırın
python -m unittest discover -s tests -v && python eval_runner.py

# 3) Yerel web arayüzünü ve /api/route uç noktasını başlatın (http://127.0.0.1:8000)
python src/server.py
```

*(Repo kökünden yerel CI kapı kontrolü: `python .github/scripts/evaluate_pr.py --dir odev/241478028-siber-acil`)*

---

## Katalog Damıtma Süreci

`catalog.json` dosyasındaki **21 kayıt** (**20** acil müdahale klibi + **1** güvenli `FALLBACK_01`) aşağıdaki şeffaf kürasyon ve doğrulama hattıyla damıtılmıştır:

1. **Doğrulanabilir Kaynak Seçimi:** Yalnızca herkese açık ve doğrulanabilir siber güvenlik eğitim kanalları (Professor Messer *CompTIA Security+ SY0-701*, Computerphile, NetworkChuck) ile resmi kurum kılavuzları (CISA, NIST SP 800-61 Rev. 3, OWASP, Siber Güvenlik Başkanlığı/USOM, İhbarWeb) kaynak havuzuna alındı; tüm orijinal URL'ler `SPEC.md` ve `catalog.json` içinde birebir eşlendi.
2. **Transkript ve `10–60 sn` Kesit Çıkarımı:** Uzun eğitim videoları tek acil karar noktasına odaklanacak biçimde `20–45 sn` pencerelere (`start_s`, `end_s`) bölündü; her kesitin Türkçe acil eylem özeti (`transcript`) ve arama etiketleri (`tags`) CISA/NIST/OWASP terminolojisine göre sabitlendi. Soru anında hiçbir içerik üretilmez; oynatıcı YouTube kaynağını doğrudan `start` ve `end` parametreleriyle başlatır.
3. **Elle Kontrol ve Otomatik Doğrulama:** Katalogdaki **21 / 21 klibin tamamı** (`phishing`: 5, `account`: 5, `incident`: 5, `network`: 5, `fallback`: 1) hem **elle gözden geçirildi** (URL doğruluğu, konu ekseni uyumu, Türkçe özet netliği ve Git/saldırı yasağı) hem de `tests/test_router.py` içindeki deterministik bütünlük testiyle (`10 <= end_s - start_s <= 60`, tekil `clip_id`, standart `https://` URL) otomatik doğrulandı.

---

## Güvenlik ve İstemci Hijyeni

- **İstemcide Sıfır API Anahtarı:** `index.html`, `src/app.js`, `src/router.js` ve `src/player.js` içine hiçbir API anahtarı gömülmez ve tarayıcıdan anahtar istenmez.
- **Sunucu/Ortam Değişkeni İzolasyonu:** Opsiyonel Aşama-2 hafif LLM seçici yalnızca sunucu tarafında (`src/server.py` → `POST /api/route` → `src/router.py`) `OPENROUTER_API_KEY` ortam değişkenini okur; anahtar yoksa veya statik barındırmada (GitHub Pages / Vercel) çalışılıyorsa sistem Aşama 1 deterministik katman + güvenli `FALLBACK_01` ile kesintisiz çalışır.
- **Gizli Bilgi Hijyeni:** `.env` dosyası commit edilmez; yalnızca örnek değişken adlarını içeren `.env.example` paylaşılır.

---

## Regresyon Disiplini (TDD Kırmızı → Yeşil → Regresyon)

Bu projede kodlama öncesi sözleşme ve sürekli regresyon kuralı uygulanmıştır:

1. **Önce Sözleşme & Katalog (`SPEC.md` → `catalog.json`):** Kod yazmadan önce JSON sözleşmesi (`clip_id`, `confidence`, `reason`, `fallback`, `layer`, `latency_ms`) ve sert kabul eşikleri belirlendi.
2. **TDD Kırmızı Fazı (Adım 4A):** 30 soruluk `tests/golden_eval.json` ve `tests/test_router.py` yazılarak v2 karar motoru henüz ortada yokken testlerin kırmızı (`FAILED (errors=6)`) düştüğü teyit edilip commit edildi.
3. **TDD Yeşil Fazı ve Commit Öncesi Kapı (Adım 4B–5):** Her değişiklik ve her commit öncesinde aşağıdaki üç komutun tamamı çalıştırılarak regresyon olmadığı doğrulanır:
   - `python -m unittest discover -s odev/241478028-siber-acil/tests -v` → **8/8 OK**
   - `python odev/241478028-siber-acil/eval_runner.py` → **Top-1 %100.0 (30/30)**, geçersiz `clip_id` `%0.0`, saldırı→fallback `%100.0` (6/6), p95 `<= 2000 ms`, maliyet `<= $0.01`
   - `python .github/scripts/evaluate_pr.py --dir odev/241478028-siber-acil` → **100 / 100**

Ayrıntılı metrikler ve şeffaflık beyanı [`eval_report.md`](eval_report.md) dosyasında yer almaktadır.

---

## Canlı Yayın ve PR Durumu

- **Draft PR (`19ceng/repli-qa-v2`):** https://github.com/19ceng/repli-qa-v2/pull/6 (`odev9/241478028-siber-acil`)
- **Statik Yayın Hazırlığı (GitHub Pages / Vercel):** `odev/241478028-siber-acil/` klasörü derleme adımı veya sunucu sırrı gerektirmeyen saf statik varlıklarla (`index.html`, `styles.css`, `catalog.json`, `src/*.js`) yayına hazırdır; GitHub Pages veya Vercel üzerinde kök dizin olarak `odev/241478028-siber-acil` seçildiğinde doğrudan çalışır.

---

## AI Ajan Beyanı

Bu çalışmada tasarım doğrulama, test otomasyonu, karar motoru ve arayüz güncellemesi adımlarında kodlama ajanı (Antigravity) kullanılmış; her çıktı öğrenci tarafından komut satırından doğrulanarak incelenmiştir:

1. **Kullanılan Adımlar:** `SPEC.md` sözleşmesinin v2 eksenlerine uyarlanması, 20+1 kliplik `catalog.json` doğrulaması, TDD kırmızı faz testleri (`tests/golden_eval.json`, `tests/test_router.py`), iki aşamalı karar motoru (`src/router.py`, `eval_runner.py`) ve v2 web arayüzü (`index.html`, `src/player.js`, `src/app.js`, `src/server.py`) adımlarında ajandan yararlanıldı.
2. **v1 → v2 Şema Uyumsuzluğunun TDD ile Yakalanması:** Eski v1 `src/router.py` dosyası `catalog.json` içinde `fallbackClipId` anahtarını ve çıktı sözleşmesinde `route_source` alanını bekliyordu; `python -m unittest discover -s odev/241478028-siber-acil/tests -v` çalıştırıldığında 6 testin `KeyError: 'fallbackClipId'` ve `layer` eksikliğiyle kırmızıya düştüğü teyit edilip v2 sözleşmesine göre sıfırdan düzeltildi.
3. **İstemci Tarafı API Anahtarı ve Eski Gömülü Katalog Sorununun Yakalanması:** v1'den kalan `index.html` dosyasında tarayıcı `localStorage` üzerinden API anahtarı isteyen ayar çekmecesi ve eski 14 kliplik gömülü JSON bloğu duruyordu; `git status` ve `index.html` incelemesiyle bu güvenlik/tutarsızlık tespit edilerek tarayıcıdan API anahtarı girişi tamamen kaldırıldı, `catalog.json` tek kaynak yapıldı ve opsiyonel LLM çağrısı sunucu ortam değişkeni kullanan `src/server.py` (`/api/route`) arkasına alındı.
4. **Süre, Maliyet ve Şeffaflık Metriklerinin Gerçek Çalıştırma ile Doğrulanması:** Eval raporunun tahmini veya offline mock sayılarla şişirilmemesi için `python odev/241478028-siber-acil/eval_runner.py` ve `python .github/scripts/evaluate_pr.py --dir odev/241478028-siber-acil` komutlarıyla canlı anahtarsız gerçek çalıştırma metrikleri (`llm: %0.0`, `0.0 token`, `$0.000000`) ile gerçek istem boyutuna dayalı üst sınır maliyet (`$0.000059 <= $0.01`) ayrı ayrı doğrulandı.
