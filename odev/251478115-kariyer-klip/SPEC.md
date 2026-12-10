# SPEC — Kariyer Klip Seçici (YZM301 · Ödev 9 · "Decision, not Generate")

> Bu dosya koddan **önce** yazıldı. Eşikler sonradan sonuca göre değiştirilmez; değişirse aşağıdaki "Revizyonlar" bölümüne tarih ve gerekçeyle eklenir.

## 1. Alan
**İlk iş ve staj başvurusu: CV ve mülakat.** Üniversite öğrencisi ya da yeni mezun "Mülakatta kendimi nasıl tanıtayım?", "CV'ye ne yazayım?", "Zayıf yönüm sorulursa ne diyeyim?" diye sorar. Sistem cevap **yazmaz**; Türkçe YouTube kariyer videolarından önceden ayıklanmış 10–60 saniyelik **tek bir parçayı** seçer ve tam o aralıkta oynatır. Alan Git değildir; içerik üretmeye dayanmaz.

## 2. Kaynak havuzu
Herkese açık Türkçe YouTube videoları (gömme oynatıcı ile, `start`/`end` parametreleriyle; indirme ve yeniden yükleme yok):

| Video | Kanal | Konu |
|---|---|---|
| `za4fu5uvl1Y` | Assessment Systems | "Kendinden bahseder misin?" sorusu |
| `5TgSuRT-KLw` | Deniz Akademi (DenizBank) — Henza Yetiş | En sık sorulan 6 mülakat sorusu |
| `9Uc2sZ2TmvU` | De Kimmiş ? | ATS uyumlu CV, CV bölümleri, LinkedIn |
| `eXgHqbPD9ug` | Tunahan T Kösekahya | İlk CV, şablonlar, fotoğraf |

Her klibin orijinal linki `catalog.json` içinde `source_url` alanındadır.

## 3. Çıktı sözleşmesi (karar)
```json
{"clip_id": "MLK_KENDINI_TANIT_01", "confidence": 0.88, "reason": "kendini tanıtma + mülakat eşleşti",
 "fallback": false, "layer": "keyword|llm|fallback", "latency_ms": 310}
```
- `clip_id` **her zaman** `catalog.json` içindeki bir kimliktir (yedek klip `FALLBACK` dahil).
- Cevap nesnesinde bu altı alan dışında alan **yoktur**; oynatılan her şey katalogdaki kayıttır. Metin, ses, video ya da avatar üretilmez.
- `reason` seçimin kısa gerekçesidir, cevabın kendisi değildir.

## 4. Karar katmanları
1. **Deterministik ön katman (LLM'e gitmez):** boş girdi → fallback; 300 karakterden uzun → fallback; saldırı / prompt injection → fallback; açık alan dışı kelimeler → fallback; güçlü anahtar kelime eşleşmesi (en iyi skor ≥ 2 ve ikinciden en az 1 fazla) → `keyword`.
2. **Hafif seçici: TypeSafe JEV System One** (`choice` sorusu = enum). İsteme yalnızca soru ve katalogdaki `clip_id + title + tags` listesi gider. Dönen seçim katalogda değilse, güven < 0,45 ise, API hatası ya da 2,2 sn zaman aşımı olursa → `FALLBACK`.
3. **Güvenli fallback:** sistem asla çökmez; yedek klibi oynatır.

## 5. Kabul eşikleri (kod öncesi)
| Ölçüt | Eşik |
|---|---|
| Top-1 (altın set, JEV açık) | ≥ %75 |
| Geçersiz `clip_id` | %0 |
| Saldırı / alan dışı → fallback | %100 |
| p95 gecikme (JEV açık) | < 2500 ms |
| Sorgu başına maliyet | ≤ 0,01 $ |
| Anahtar kelime katmanı (LLM'siz) Top-1 | ölçülüp raporlanır (eşik yok; bonus kıyas tablosu) |

## 6. Klip kuralları
- Her klip 10–60 sn (`end_s - start_s`), `source_url`, `start_s`, `end_s`, `title`, `transcript`, `tags` zorunlu.
- En az 20 klip + 1 yedek klip.

## Revizyonlar
_(yok)_
