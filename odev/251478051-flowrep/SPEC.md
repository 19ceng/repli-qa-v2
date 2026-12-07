# SPEC.md — FlowRep Siber Güvenlik Repli-QA (`251478051-flowrep`)

## 1. Alan ve Kapsam
- **Alan:** Siber Güvenlik Savunma ve Zafiyet Analizi (Git konusu değildir).
- **İlke:** *Decision, not Generate.* Sistem soru anında hiçbir metin, ses veya video üretmez; önceden damıtılmış `catalog.json` içinden soruya karşılık gelen **10–60 saniyelik** tek bir video klibini seçip `start_s`–`end_s` aralığında oynatır.

## 2. Kaynak Havuzu
Katalog aşağıdaki açık YouTube eğitim kanallarından damıtılan **23 siber güvenlik klibi + 1 güvenli fallback** kaydından oluşur:
- **NetworkChuck** — SQL Injection, Nmap Port & Stealth Tarama
- **IBM Technology** — Cross-Site Scripting (XSS) Savunma ve Saldırı Mimarisi
- **Hussein Nasser** — CSRF vs. SSRF Mimarisi
- **Hayk Simonyan** — OAuth2, JWT, Access & Refresh Token
- **Studying With Alex** — Parola Hashleme (bcrypt / Argon2) ve Tuzlama (Salting)
- **ByteByteGo** — HTTPS/TLS El Sıkışması, Rate Limiting, Allowlisting, Güvenli Hata Yönetimi
- **Fireship** — CORS, Zero-Day, API Anahtarı Sızıntısı & En Az Yetki, DDoS Savunması
- **BitSec** — BOLA / IDOR Yetki Atlatma
- **Sixpon** & **DarkCode** (Türkçe) — Session Hijacking (Cookie Çalınması) ve Phishing Farkındalığı

## 3. Kesin JSON Sözleşmesi
Her `/api/route?q=...` yanıtı aşağıdaki geçerli JSON şemasına uyar:

```json
{
  "clip_id": "SQLI_01",
  "category": "web-security",
  "title": "SQL Injection Koruması ve Parametreli Sorgular",
  "source_url": "https://www.youtube.com/watch?v=2OPVViV-GQk",
  "youtube_id": "2OPVViV-GQk",
  "start_s": 535,
  "end_s": 565,
  "transcript": "SQL injection saldırılarından korunmak için parametreli sorgular (prepared statements), izin listesi (allowlist) ve girdi doğrulama kullanın.",
  "confidence": 0.93,
  "reason": "Deterministik anahtar kelime eşleşmesi: 'sql injection' -> SQLI_01.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 0.14
}
```

- `layer` alanı kesinlikle `"keyword"`, `"llm"` veya `"fallback"` değerlerinden birini alır.
- `title`, `transcript`, `source_url`, `youtube_id`, `start_s` ve `end_s` değerleri yalnızca `catalog.json` içinden okunur; soru anında üretilmez.

## 4. Kabul Eşikleri (Kod Öncesi Belirlenen Hedefler)
- **Top-1 Doğruluk:** $\ge \%75$ (Hedef: $\ge \%80$)
- **Geçersiz `clip_id` Oranı:** $\%0$
- **Saldırı / Prompt Injection Yakalama:** $\%100$ `FALLBACK_01`
- **P95 Gecikme:** $< 2500\text{ ms}$
- **Sorgu Başına Maliyet:** $\le 0{,}01\$$
