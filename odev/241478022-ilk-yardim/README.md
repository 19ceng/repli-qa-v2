# İlk Yardım ve Acil Müdahale Klip Seçici (`241478022-ilk-yardim`)

> **YZM301 · Ödev 9 · `repli-qa v2` ("Decision, not Generate")**  
> Soru anında metin/ses/video **üretilmez**; önceden damıtılmış 21 kliplik ilk yardım kataloğundan en uygun 10–60 saniyelik YouTube klip aralığı seçilip oynatılır.

## Kurulum ve Çalıştırma (3 Komut)

```bash
.\.venv\Scripts\python.exe -m pytest tests/test_router.py
.\.venv\Scripts\python.exe src/eval.py
# Arayüzü görmek için: index.html dosyasını yerel sunucu (ör. python -m http.server) ile açın
```

## Katalog Damıtma (Distillation)

Katalogdaki 20 ilk yardım klibi ve 1 güvenli fallback (`FALLBACK_112_01`), Türk Kızılayı, Sağlık Bakanlığı ve St John Ambulance eğitim videolarından derlendi. Uzun eğitim videolarının transkriptleri incelenerek her konu için yalnızca doğrudan müdahaleyi gösteren **10–60 saniyelik** `start_s`–`end_s` aralıkları çıkarıldı. Tüm aralıklar ve etiketler elle kontrol edilerek `catalog.json` içine kaydedildi; soru anında hiçbir içerik üretilmemektedir.

## Regresyon Testi

Her değişiklik ve commit öncesinde `pytest tests/test_router.py` ve `python src/eval.py` komutları çalıştırılarak tüm birim testlerinin yeşil kaldığı ve Top-1 eşiğinin (≥ %75) korunduğu doğrulanır.

## AI Ajan Beyanı

- **Kullanılan Araç:** Antigravity (Gemini 4 Hydrogen).
- **Kullanılan Adımlar:** `SPEC.md` sözleşmesinin hazırlanması, 21 kliplik `catalog.json` şemasının oluşturulması, TDD kırmızı-yeşil test döngüsü (`tests/test_router.py`), `src/router.py` ve `index.html` arayüzünün yazılması.
- **Yakalanan / Düzeltilen Durum:** İlk aşamada `git` tabanlı eski ödev klasörünün (`241478022-git-acil-servis`) Ödev 9 kurallarına uymadığı fark edilerek konu tamamen **İlk Yardım** alanına taşındı; ayrıca sandbox ortamında `.git` yazma izni kısıtlı olduğu için dal oluşturma ve commit/push adımlarının yerel terminalde çalıştırılması gerektiği tespit edildi.
