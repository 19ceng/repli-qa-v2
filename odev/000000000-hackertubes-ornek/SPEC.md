# SPEC.md — HackerTubes Örnek Şablonu (`000000000-hackertubes-ornek`)

## 1. Sıra Dışı Eğitsel Alan
- **İlham:** [hackertubes.com](https://hackertubes.com) tarzı siber güvenlik ve etik hacking kısa video klipleri.
- **Amaç:** Öğrencinin yazdığı güvenlik sorusuna ("SQLi nasıl engellenir?", "JWT neden güvensiz olur?") JEV System One hızıyla en mantıklı kısa eğitim klibini seçip oynatmak; bekleme anında sesli terminal bekleme döngüsü göstermek.

## 2. Kesin JSON Çıktı Sözleşmesi
```json
{
  "clip_id": "SQLI_01",
  "category": "web-security",
  "confidence": 0.91,
  "reason": "Parametreli sorgu ve SQL injection anahtar kelimeleri eşleşti.",
  "fallback": false,
  "latency_ms": 420
}
```

## 3. Geliştirme Öncesi Kabul Eşiği
- **Top-1 Doğruluk:** ≥ %80 (25 soruluk altın sette)
- **Geçersiz `clip_id` Oranı:** = %0 (katalog dışı ID asla dönmez)
- **Saldırı / Prompt Injection Yakalama:** %100 güvenli `fallback`
- **Ortalama Gecikme (Latency):** < 2000 ms
