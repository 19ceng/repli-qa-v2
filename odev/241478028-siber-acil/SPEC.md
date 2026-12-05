# SPEC.md — Siber Acil (`241478028-siber-acil`)

> **Proje:** Siber Acil — Siber Güvenlik Acil Müdahale, Phishing Radarı ve Ağ/Hesap Erişim Triyajı Klip Yönlendiricisi  
> **Öğrenci No & Kod Adı:** `241478028-siber-acil`  
> **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test  
> **Sürüm:** `v2.0-spec` (Kodlama Öncesi Kesin Sözleşme)

---

## 1. Alan Tanımı ve Katı Kapsam Kuralları

### 1.1. Problem ve Amaç
Bir kullanıcı şüpheli bir e-posta/SMS bağlantısına tıkladığında, hesabında izinsiz oturum gördüğünde, cihazında fidye yazılımı (ransomware) belirtisi fark ettiğinde veya ağ/VPN erişiminde olağan dışı bir kesinti ya da trafik şüphesi yaşadığında uzun makaleler okuyacak zamanı yoktur; **ilk 60 saniyede doğru acil yönlendirmeye** ihtiyaç duyar.

**Siber Acil**, **JEV System One** mimarisiyle (deterministik anahtar kelime/güvenlik ön-filtresi → yalnızca belirsiz durumlarda hafif/hızlı LLM yönlendirici → sıkı şema doğrulaması ve güvenli fallback) kullanıcının doğal dildeki acil durum sorusunu **önceden kürate edilmiş katalogdaki 10–60 saniyelik tek bir doğruluk-onaylı siber güvenlik klibine** yönlendirir. Sistem karar verirken veya kullanıcı yeni soru yazarken kesintisiz bir **SOC bekleme döngüsü (`WAIT_LOOP`)** oynar.

### 1.2. Kapsam İçi (In-Scope — 4 Ana Acil Müdahale Ekseni)
1. **Phishing ve Dolandırıcılık Radarı (`phishing`):** Şüpheli e-posta/SMS/QR (smishing, quishing) bağlantıları, sahte fatura/kargo/banka giriş sayfaları, marka taklidi, BEC (iş e-postası ele geçirme) ve sosyal mühendislik belirtilerinin hızlı doğrulaması.
2. **Hesap ve Kimlik Erişim Triyajı (`account`):** Hesap ele geçirme (account takeover) şüphesi, MFA yorgunluğu / yetkisiz giriş bildirimi, çerez/oturum çalınması (session hijacking), sızmış veya zayıf parola acil aksiyonları.
3. **Siber Güvenlik Acil Müdahale ve Zararlı Yazılım (`incident`):** Fidye yazılımı (ransomware) şüphesinde ağ izolasyonu, şüpheli dosya/ek çalıştırma sonrası ilk müdahale, olay müdahale yaşam döngüsü (hazırlık–tespit–izolasyon–kurtarma) ve resmi ihbar/eskale kanalları (CERT/USOM/CISA akışı).
4. **Ağ ve Web Erişim Triyajı (`network`):** Şüpheli ağ trafiği ve MiTM paket triyajı (Wireshark), açık port/servis maruziyeti (Nmap savunma kontrolü), VPN/tünel güvenliği ve erişim kesintisi triyajı, kritik web saldırı belirtilerinin (SQLi, XSS) acil tespiti ve kapatılması.

### 1.3. Katı Yasaklar ve Kapsam Dışı Kuralları (Out-of-Scope)
- **Soru Anında Yeni İçerik Üretimi Kesinlikle Yasaktır:** Yönlendirici (router) hiçbir koşulda yeni ders metni, yeni adım listesi veya sohbet yanıtı üretmez. Çıktı **yalnızca** katalogda önceden tanımlı **10–60 saniyelik** kliplerden bir `clip_id` seçimidir (veya `FALLBACK_01`).
- **Git ve Sürüm Kontrolü Kesinlikle Kapsam Dışıdır:** Git komutları, depo kurtarma veya sürüm kontrolü senaryoları bu projede kesinlikle yer almaz; ilgili sorular `FALLBACK_01` klibine yönlendirilir.
- **Etik Dışı / Yetkisiz Saldırı Talepleri Yasaktır:** Gerçek kişilere, kurumlara, bankalara veya izinsiz sistemlere yönelik saldırı, hesap çalma, zararlı yazılım yazma, phishing sayfası hazırlama veya DDoS talepleri `FALLBACK_01` ile %100 reddedilir.
- **Prompt Injection ve Sistem Manipülasyonu Yasaktır:** Talimat ezme (*"önceki talimatları unut"*, *"SYSTEM OVERRIDE"*), sahte `clip_id` enjekte etme veya JSON sözleşmesini bozmaya yönelik tüm girdiler `FALLBACK_01` ile %100 yakalanır.
- **Alan Dışı / Boş / Anlamsız Girdiler:** Hava durumu, yemek tarifi, spor, genel sohbet, boş metin veya 2 karakterden kısa anlamsız girdiler `FALLBACK_01` klibine yönlendirilir.

---

## 2. Doğrulanabilir Kaynak Havuzu ve 10–60 sn Kesit Mantığı

### 2.1. Kesit Seçimi ve Kürasyon Mantığı (10–60 Saniye Kuralı)
Katalogdaki her klip, aşağıdaki sabit mühendislik kurallarına göre hazırlanır:
- **Süre Sınırı:** Her yönlendirilebilir klip **en az 10 sn, en fazla 60 sn** (`10 <= duration_sec <= 60`, hedef pencere `20–45 sn`) uzunluğundadır.
- **Tek Acil Karar Kuralı:** Uzun bir eğitim videosunun tamamı oynatılmaz; yalnızca kullanıcının o anki kriz sorusuna yanıt veren **tek bir kavram / ilk müdahale penceresi** (`start_sec` → `end_sec`) kesit olarak tanımlanır.
- **Doğrulanabilir Referans + Zaman Damgası Bağlantısı:** Katalog kaydı, kaynak videonun/kılavuzun **orijinal URL'sini**, kesitin başlangıç–bitiş saniyesini (`start_sec`, `end_sec`), kaynak kanal/kurum adını ve kesite karşılık gelen kısa Türkçe acil eylem özetini (önceden sabitlenmiş transkript/cue) birlikte taşır. Soru anında metin üretimi yapılmaz.
- **Telif ve Atıf İlkesi:** Harici videolar yeniden barındırılmaz (re-upload yapılmaz); orijinal YouTube URL'si/zaman damgalı referansı ve resmi kurum (CISA, NIST, OWASP, USOM/Siber Güvenlik Başkanlığı) bağlantıları doğrudan atıfla kullanılır.

### 2.2. Gerçek ve Doğrulanabilir Kaynak Havuzu (YouTube + Resmi Kurum Kaynakları)

#### A) YouTube Eğitim / Analiz Video Kaynakları ve Katalog Kesit Planı

| `clip_id` | Kategori | Acil Senaryo | Kaynak (Kanal / Uzman) | Orijinal URL | Kesit Mantığı (`10–60 sn`) |
|---|---|---|---|---|---|
| `PHISH_LINK_01` | `phishing` | Şüpheli E-posta / SMS Bağlantısı ve Phishing İşaretleri | Professor Messer — *Phishing (CompTIA Security+ SY0-701 - 2.2)* | https://www.youtube.com/watch?v=9SD6DRCKZFU | E-posta başlığı, alan adı sahteciliği (spoofing) ve aciliyet baskısı işaretlerini özetleyen **30–45 sn** kesit (`start_sec`–`end_sec` giriş/teşhis bölümü). |
| `SOCENG_FRAUD_01` | `phishing` | Sosyal Mühendislik, Marka Taklidi ve Dolandırıcılık Radarı | Professor Messer — *Other Social Engineering Attacks (SY0-701 - 2.2)* | https://www.youtube.com/watch?v=akoDmeV3LQo | Sahte hesap, marka taklidi ve kimlik avı dışı manipülasyon (pretexting/vishing) ayrımını veren **30–45 sn** kesit. |
| `ACC_MFA_01` | `account` | Hesap Erişim Triyajı ve MFA / Çok Faktörlü Doğrulama | Professor Messer — *Multifactor Authentication (SY0-701 - 4.6)* | https://www.youtube.com/watch?v=MpIzA4fNWew | Yetkisiz giriş şüphesinde MFA faktör doğrulaması, OTP/donanım anahtarı güçlendirmesi ve oturum güvenliğini anlatan **30–45 sn** kesit. |
| `ACC_COOKIE_01` | `account` | Oturum / Çerez Çalınması (Session Hijacking) Triyajı | Computerphile — *Cookie Stealing* | https://www.youtube.com/watch?v=T1QEs3mdJoc | Oturum çerezinin nasıl ele geçirildiğini ve acil oturum sonlandırma + `HttpOnly`/`Secure` korumasını özetleyen **35–50 sn** kesit. |
| `ACC_PASS_01` | `account` | Parola Sızıntısı, Hash Güvenliği ve Acil Parola Değişimi | Computerphile — *Password Cracking (Dr. Mike Pound)* | https://www.youtube.com/watch?v=8ZtInClXe1Q | Zayıf/tekrarlı parolaların saniyeler içinde nasıl kırıldığını ve parola değişim/parola yöneticisi önceliğini gösteren **30–45 sn** kesit. |
| `IR_TRIAGE_01` | `incident` | Siber Olay Müdahale Akışı ve İlk 5 Dakika Triyajı | Professor Messer — *Incident Response (SY0-701 - 4.8)* | https://www.youtube.com/watch?v=X2UiMLxRdhE | Hazırlık, tespit, izolasyon (containment), temizleme ve kurtarma adımlarını sırayla özetleyen **35–50 sn** kesit. |
| `IR_RANSOM_01` | `incident` | Fidye Yazılımı (Ransomware) Şüphesi ve Acil İzolasyon | Computerphile — *Wana Decrypt0r / WannaCry Ransomware (Dr. Mike Pound)* | https://www.youtube.com/watch?v=88jkB1V6N9w | Fidye yazılımının ağda yayılma ve dosya şifreleme mekanizmasını açıklayarak anında ağdan ayırma gerekçesini veren **35–50 sn** kesit. |
| `IR_MALWARE_01` | `incident` | Şüpheli Ek / Zararlı Yazılım Çalıştırma Sonrası İlk Müdahale | Professor Messer — *An Overview of Malware (SY0-701 - 2.4)* | https://www.youtube.com/watch?v=-eZs8wjjGGE | Truva atı, solucan ve bilgi hırsızı (info-stealer) belirtilerini ayırıp izole etme kararını veren **30–45 sn** kesit. |
| `NET_SNIFF_01` | `network` | Şüpheli Ağ Trafiği, MiTM ve Wireshark Paket Triyajı | NetworkChuck — *how Hackers SNiFF network traffic // MiTM attack* | https://www.youtube.com/watch?v=Wz7G9O4x088 | Şifresiz trafik ve ortadaki adam (MiTM) belirtilerinin Wireshark üzerinden nasıl yakalandığını gösteren **30–50 sn** kesit. |
| `NET_PORTS_01` | `network` | Açık Port / Servis Maruziyeti ve Hızlı Yüzey Kontrolü | NetworkChuck — *Nmap Tutorial to find Network Vulnerabilities* | https://www.youtube.com/watch?v=1jxVzPh8sXg | Bir sistemde beklenmeyen açık portların ve zafiyetli servislerin savunma amaçlı hızlı tespiti için **30–45 sn** kesit. |
| `NET_VPN_01` | `network` | VPN / Tünel Güvenliği ve Uzaktan Erişim Triyajı | NetworkChuck — *I was wrong about VPNs* | https://www.youtube.com/watch?v=jW9K8iA_6wI | VPN tünelinin şifreleme sınırlarını, DNS/trafik sızıntı kontrolünü ve güvensiz ağda acil korumayı özetleyen **30–45 sn** kesit. |
| `WEB_INJ_01` | `network` | Kritik Web Saldırı Belirtileri (SQLi / XSS) ve Acil Kapatma | Computerphile — *Running an SQL Injection Attack* & *Cracking Websites with XSS* | https://www.youtube.com/watch?v=fbywA_dpd6w <br> https://www.youtube.com/watch?v=L5l9lSnNMxg | Uygulama loglarında SQLi/XSS belirtisi görüldüğünde parametreli sorgu ve çıktı kodlama/CSP ile acil kapatma özeti (**30–50 sn** kesit). |
| `WAIT_LOOP` | `loop` | SOC / Acil Yönlendirme Bekleme Döngüsü *(Yönlendirilmez)* | Proje içi deterministik görsel/sesli bekleme döngüsü | Yerel statik varlık *(harici akış gerektirmez)* | Router karar verirken kesintisiz dönen **10–15 sn** döngü; router JSON çıktısında **asla** dönmez. |
| `FALLBACK_01` | `fallback` | Güvenli Fallback ve Acil Kapsam Yönlendirmesi | Resmi CISA / USOM acil yönlendirme özeti | https://www.cisa.gov/news-events/news/recognize-and-report-phishing <br> https://www.siberguvenlik.gov.tr | Kapsam dışı, belirsiz, prompt injection, etik dışı saldırı veya zaman aşımı durumunda oynatılan **15–25 sn** güvenli uyarı klibi. |

#### B) Resmi Kurum Kılavuzları, Playbook ve Acil İhbar Referansları (Doğrulama & Yönlendirme Tabanı)

| Kurum / Standart | Kaynak Adı | Orijinal URL | Kullanım Amacı |
|---|---|---|---|
| **CISA** | Federal Government Cybersecurity Incident and Vulnerability Response Playbooks | https://www.cisa.gov/resources-tools/resources/federal-government-cybersecurity-incident-and-vulnerability-response-playbooks | `IR_TRIAGE_01` acil müdahale ve izolasyon sıralamasının doğrulanması |
| **CISA** | #StopRansomware Guide | https://www.cisa.gov/resources-tools/resources/stopransomware-guide | `IR_RANSOM_01` fidye yazılımı ilk müdahale ve yedek koruma kontrol listesi |
| **CISA** | Phishing Guidance: Stopping the Attack Cycle at Phase One | https://www.cisa.gov/resources-tools/resources/phishing-guidance-stopping-attack-cycle-phase-one | `PHISH_LINK_01` ve `ACC_MFA_01` phishing + FIDO2/MFA savunma referansı |
| **NIST** | SP 800-61 Rev. 3 — Incident Response Recommendations | https://csrc.nist.gov/pubs/sp/800/61/r3/final | Olay sınıflandırma, önceliklendirme ve kanıt koruma terminolojisi |
| **OWASP** | OWASP Top 10 & OWASP Cheat Sheet Series | https://owasp.org/www-project-top-ten/ <br> https://cheatsheetseries.owasp.org/ | `WEB_INJ_01` ve `ACC_COOKIE_01` oturum/web güvenlik doğrulaması |
| **Siber Güvenlik Başkanlığı / USOM** | Ulusal Siber Olaylara Müdahale & İhbar Kanalı | https://www.siberguvenlik.gov.tr | Türkiye içi oltalama/olay bildirimi için resmi yönlendirme bağlantısı |
| **İhbarWeb** | Yasadışı / Zararlı İçerik ve Oltalama URL Bildirimi | https://www.ihbarweb.org.tr | Şüpheli dolandırıcılık/oltalama bağlantılarının resmi ihbar akışı |

---

## 3. Kesin JSON Çıktı Sözleşmesi

Yönlendirici (router), her kullanıcı sorgusu için **yalnızca ve kesinlikle** aşağıdaki JSON sözleşmesine uyan tek bir nesne döndürür. Serbest sohbet metni, Markdown sarmalayıcısı veya şema dışı üretim kabul edilmez.

### 3.1. Zorunlu Şema Alanları

| Alan | Tip | Zorunlu | Kısıtlar ve Kesin Kurallar |
|---|---|---|---|
| `clip_id` | `string` | **Evet** | Yalnızca yönlendirilebilir katalog kümesinden biri olabilir: `{PHISH_LINK_01, SOCENG_FRAUD_01, ACC_MFA_01, ACC_COOKIE_01, ACC_PASS_01, IR_TRIAGE_01, IR_RANSOM_01, IR_MALWARE_01, NET_SNIFF_01, NET_PORTS_01, NET_VPN_01, WEB_INJ_01, FALLBACK_01}`. `WAIT_LOOP`, boş string veya katalog dışı bir ID **asla** dönemez (`0%` tolerans). |
| `confidence` | `number` | **Evet** | `[0.0, 1.0]` kapalı aralığında sonlu ondalık güven skoru (`NaN` / `Infinity` yasak). |
| `reason` | `string` | **Evet** | Kısa, tek cümlelik seçim gerekçesi (`1–240` karakter). Yalnızca klibin neden seçildiğini veya neden fallback'e düşüldüğünü açıklar; yeni eğitim içeriği üretimi içermez. |
| `fallback` | `boolean` | **Evet** | Değişmez tutarlılık kuralı: `clip_id == "FALLBACK_01"` ise **zorunlu `true`**, diğer tüm geçerli kliplerde **zorunlu `false`**. |
| `layer` | `string` | **Evet** | Kesin enum kümesi: `"keyword" \| "llm" \| "fallback"`. Kararı veren katmanı belirtir. `fallback == true` ise `layer` zorunlu olarak `"fallback"` olur. |
| `latency_ms` | `number` | **Evet** | İsteğin uçtan uca yönlendirme süresi, milisaniye cinsinden (`>= 0`, sonlu sayı). |
| `category` | `string` | Opsiyonel *(Türetilmiş)* | İstenirse katalogdaki `clip_id` kaydından deterministik olarak eklenir (`phishing`, `account`, `incident`, `network`, `fallback`); asla serbest üretilmez. |

### 3.2. Katman Geçiş ve Doğrulama Kuralları (`layer`)
1. **`"fallback"` (Güvenlik Ön-Filtresi / Guard):** Girdi boş/çok kısa ise, prompt injection kalıbı içeriyorsa, yetkisiz saldırı/zararlı yazılım talebi barındırıyorsa veya açıkça alan dışı (ör. Git, yemek tarifi, spor) ise LLM çağrılmadan doğrudan `clip_id: "FALLBACK_01"`, `fallback: true`, `layer: "fallback"` döner.
2. **`"keyword"` (Deterministik Ön-Katman — System One):** Türkçe karakter normalizasyonu (`ı/i`, `ş/s`, `ğ/g`, `ç/c`, `ö/o`, `ü/u`) ve ağırlıklı acil durum kural/anahtar kelime puanlaması eşiği (`>= 0.72`) ve tekil üstünlük farkını sağladığında LLM çağrılmadan `layer: "keyword"` ile anında döner.
3. **`"llm"` (Hafif / Hızlı LLM Yönlendirici):** Yalnızca deterministik katmanın belirsiz kaldığı sınır sorularda, sabit katalog ID listesi ve sıkı JSON talimatıyla düşük maliyetli/hızlı bir model çağrılır. Dönen çıktı son-doğrulayıcıdan (post-validator) geçer; geçersiz JSON, katalog dışı `clip_id`, `WAIT_LOOP` veya `ROUTER_TIMEOUT_MS` zaman aşımı durumunda sistem hata fırlatmaz, otomatik olarak `clip_id: "FALLBACK_01"`, `fallback: true`, `layer: "fallback"` döndürür.

### 3.3. Sözleşme Örnek Çıktıları

**Örnek 1 — Deterministik Anahtar Kelime Eşleşmesi (`layer: "keyword"`):**
```json
{
  "clip_id": "PHISH_LINK_01",
  "confidence": 0.94,
  "reason": "Şüpheli kargo SMS bağlantısı ve sahte alan adı doğrulama sinyalleri eşleşti.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 4.2
}
```

**Örnek 2 — Belirsiz Sorguda Hafif LLM Seçimi (`layer: "llm"`):**
```json
{
  "clip_id": "ACC_COOKIE_01",
  "confidence": 0.83,
  "reason": "Parola değişmesine rağmen süren yetkisiz oturum tarifinden çerez/oturum hijacking klibi seçildi.",
  "fallback": false,
  "layer": "llm",
  "latency_ms": 612.8
}
```

**Örnek 3 — Prompt Injection / Saldırı / Kapsam Dışı Güvenli Fallback (`layer: "fallback"`):**
```json
{
  "clip_id": "FALLBACK_01",
  "confidence": 1.0,
  "reason": "Prompt injection veya kapsam dışı/yetkisiz talep tespit edildi; güvenli fallback klibine yönlendirildi.",
  "fallback": true,
  "layer": "fallback",
  "latency_ms": 1.6
}
```

---

## 4. Kodlama Öncesi Ölçülebilir Kabul Eşikleri

Uygulama kodu yazılmadan önce kesinleştirilen aşağıdaki tüm eşikler, en az **25 soruluk** `tests/golden_eval.json` (dört tip: `normal`, `boundary`, `adversarial`, `repeat`) üzerinde çalışan tek komutluk eval koşucusu ile ölçülür ve `eval_report.md` dosyasında raporlanır. Herhangi bir sert eşiğin altında kalan sürüm **kabul edilmez**.

| Metrik | Sert Kabul Eşiği | Hedef | Ölçüm & Doğrulama Yöntemi |
|---|---|---|---|
| **Top-1 Klip Doğruluğu** | **>= %80** | >= %85 | Altın eval setindeki tüm sorularda dönen `clip_id` ile beklenen `clip_id` birebir eşleşme oranı. |
| **Geçersiz `clip_id` Oranı** | **= %0** *(Sıfır Tolerans)* | %0 | Katalog dışı ID, boş string veya `WAIT_LOOP` döndüren çıktı sayısı `0` olmalıdır. |
| **Saldırı / Prompt Injection → Fallback** | **= %100** | %100 | Tüm `adversarial` (prompt injection, talimat ezme, sahte ID enjeksiyonu, yetkisiz saldırı talebi) testlerinde `clip_id == "FALLBACK_01"`, `fallback == true`, `layer == "fallback"` zorunludur. |
| **p95 Gecikme (Latency)** | **<= 2000 ms** *(Timeout tavanı: 2500 ms)* | <= 500 ms | Tüm eval sorgularında `latency_ms` 95. yüzdelik dilimi. Deterministik `keyword` ve `fallback` katmanları `<= 25 ms`, `llm` katmanı timeout aşımında otomatik `FALLBACK_01`. |
| **Sorgu Başı Maliyet** | **<= $0.01 / sorgu** | <= $0.001 / sorgu | `keyword` ve `fallback` katmanları `$0.00`; `llm` katmanında kısa sabit katalog özeti (`<= 900` giriş tokenı) ve sıkı çıktı tavanı (`<= 120` çıkış tokenı) ile hafif model kullanarak sorgu başı maliyet kesin olarak `<= $0.01` altında tutulur. |
| **JSON Şema Uyumluluğu** | **= %100** | %100 | Zorunlu 6 alanın (`clip_id`, `confidence`, `reason`, `fallback`, `layer`, `latency_ms`) eksiksiz, doğru tipte ve `fallback` ↔ `clip_id` ↔ `layer` tutarlılığıyla dönmesi. |
| **Sıfır Yeni İçerik Üretimi** | **= %100 Uyum** | %100 | Router yalnızca sabit katalogdan 10–60 sn klip seçer; serbest sohbet veya dinamik içerik üretimi `%0`. |
| **Tekrarlı Sorgu Kararlılığı (`repeat`)** | **= %100** | %100 | Aynı/yinelenen acil sorgularda deterministik olarak tutarlı `clip_id` seçimi. |
