# AGENTS.md — `repli-qa` Çalışma Sözleşmesi

Bu dosya, `repli-qa` reposunda çalışan hem insan mühendisler hem de kodlama ajanları (Cursor, Claude Code, Codex, Antigravity vb.) için bağlayıcı kuralları tanımlar.

> **Ders:** YZM301 — Yazılım Mühendisliği Gerçekleme ve Test  
> **Öğretim Üyesi:** Dr. Nurettin ŞENYER

---

## 1. Altın Kapsam Kuralı (CI Tarafından Zorunlu Tutulur)

- Öğrenci PR'ları **YALNIZCA** `odev/<ogrenci-no>-<kod-adi>/` klasörüne dokunabilir.
- Kök dizindeki dosyalara (`README.md`, `AGENTS.md`, `.github/**`, `LEADERBOARD.md` vb.) veya başka bir öğrencinin klasörüne dokunan PR'lar CI kapısından **otomatik reddedilir**.
- Klasör adı formatı zorunludur: `^[0-9]{6,}-[a-z0-9-]+$` (ör. `220101042-hackertubes`).

---

## 2. Güvenlik ve Gizli Bilgi Hijyeni

- `.env` dosyası veya gerçek API anahtarları (`sk-or-v1-...`, `sk-proj-...`, `AIzaSy...`, `ghp_...`) **asla** commit edilmez.
- Yalnızca `.env.example` dosyası paylaşılır.
- CI tarayıcısı gizli anahtar tespit ederse PR **HARD FAIL** ile bloke edilir.

---

## 3. Mühendislik ve Eval İlkeleri (Karpathy 4 Kuralı × YZM301)

1. **Kodlamadan Önce Düşün (`SPEC.md`):** Yönlendirici (router) için kesin JSON çıktı sözleşmesini ve kabul eşiğini (ör. Top-1 ≥ %80, geçersiz `clip_id` = %0) kod yazmadan **önce** belirle.
2. **Önce Basitlik (JEV System One):** Ağır sohbet ajanları yerine deterministik ön-filtre (anahtar kelime / kural) + hafif/hızlı LLM (OpenRouter / Qwen vb.) + güvenli `fallback` klibi kullan.
3. **Cerrahi Değişiklik:** Gereksiz soyutlama ve kopyala-yapıştır kod ("AI slop") üretme. Her dosyanın net bir sorumluluğu olsun.
4. **Hedef Odaklı Doğrulama (Eval-First):** En az 25 soruluk `tests/golden_eval.json` (normal, sınır/belirsiz, saldırı/prompt-injection, tekrarlı) ve tek komutla çalışan eval koşucusu + `eval_report.md` olmadan iş "bitti" sayılmaz.

---

## 4. Ajan Beyanı (Zorunlu)

Kodlama ajanı kullanmak serbesttir ve teşvik edilir. Ancak her öğrenci `odev/<ogrenci-no>-<kod-adi>/README.md` dosyasında **"AI Ajan Beyanı"** başlığı altında hangi araçları kullandığını ve **ajanın hangi hatasını kendisinin yakalayıp düzelttiğini** 3–5 maddeyle dürüstçe yazmalıdır.
