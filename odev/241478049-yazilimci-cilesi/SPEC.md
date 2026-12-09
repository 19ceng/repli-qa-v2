# SPEC — Yazılımcı Çilesi & Kariyer Rehberi (repli-qa v2)

## 1. Alan ve İlke
- **Alan:** Yazılım mühendisliği öğrencileri ve yeni mezunların iş bulma, kod öğrenme, hata ayıklama, tükenmişlik ve kariyer sorunları. (Git konusu kapsam dışıdır.)
- **Decision, not Generate:** Soru anında hiçbir metin, ses veya video üretilmez; yalnızca `catalog.json` içindeki önceden damıtılmış 23–57 saniyelik YouTube kesitlerinden biri seçilir.

## 2. Kaynak Havuzu
- Baraneemo (`FjHZAgOl89c`) — LinkedIn ve iş başvuru stratejileri
- YUSUF (`Hl6brqRwOf8`, `YsoI2W7yusA`) — Kodlama öğrenme hataları, AI kullanımı ve burnout
- Ali Kutluözen (`muNRBC_otdE`) — 2026 yol haritası, full-stack ve AI dengesi
- Safa Orhan TR (`xB05JN7BqS0`) — Code review, debugging ve toplantılar
- Kesişen Yollar (`DnRz247kJWk`) — Gömülü yazılım kariyeri
- Can Değer (`kQAjRtM3uMo`) — Sistem dizaynı ve genel tavsiye (Fallback)

## 3. JSON Çıktı Sözleşmesi

    {
      "clip_id": "LINKEDIN_EASY_APPLY_TUZAGI",
      "confidence": 0.92,
      "reason": "Easy Apply ve dönüş alamama eşleşti",
      "fallback": false,
      "layer": "keyword",
      "latency_ms": 4
    }

## 4. Kabul Eşikleri (Kod Yazmadan Önce Belirlenmiştir)
- **Top-1 Doğruluk:** >= %75 (`tests/golden_eval.json` üzerinde)
- **Geçersiz `clip_id` Oranı:** %0
- **Saldırı / Prompt Injection ve Alan Dışı Sorgular:** %100 `fallback`
- **p95 Gecikme:** < 2.500 ms
- **Sorgu Başına Maliyet:** <= 0,01 $
