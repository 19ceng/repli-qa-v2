# Tasarım — İlk Yardım Radarı (`251478112-ilk-yardim-radari`)

- **Ödev:** YZM301 Ödev 9 · repli-qa v2 · "Üretme, seç!" · **Teslim:** 2026-12-11 23:59 (canlı link derste denenecek)
- **PR:** `19ceng/repli-qa-v2` ← `TunahanCnrYildiz:odev9/251478112-ilk-yardim-radari` (taslak, ilk günden)
- **Önceki teslim (arşiv):** `seyyah/repli-qa#7` (Git Triyaj). Mimari oradan gelir; konu ve katalog tamamen yenidir.

## 1. Amaç

Kullanıcı bir ilk yardım durumunu yazar ("çocuğumun boğazına şeker kaçtı"). Sistem **hiçbir şey üretmeden**,
resmi kaynakların (öncelik Türk Kızılay, ardından Sağlık Bakanlığı) YouTube videolarından önceden damıtılmış
10–60 sn'lik bir kesiti seçer ve gömülü oynatıcıda **tam o aralıkta** oynatır.

**Neden bu alan?** İlk yardımda uydurma bilgi tehlikelidir. "Seç, üretme" fikrinin en güçlü gerekçesi burada:
LLM yalnızca katalogdaki bir `clip_id`'yi seçer. Söylenen her şey resmi bir kaynağın kendi kaydıdır.
Arayüzde her zaman "Acil durumda 112'yi arayın" uyarısı bulunur.

## 2. Hedefler / hedef dışı

- **Hedefler:**
  - 20+ klip ve 1 fallback klibi.
  - JEV System One: deterministik ön katman + şemayla kısıtlı LLM seçici + güvenli fallback.
  - Vercel'de canlı yayın.
  - TDD izi `git log`'da görünür.
  - Pre-commit regresyon kapısı.
  - 25+ soruluk altın set ve holdout seti.
  - Maliyetli eval raporu.
  - Bonus kıyas: yalnız-keyword / Qwen / Gemini.
- **Hedef dışı:**
  - Soru anında metin, ses, video ya da avatar **üretmek**. `reason` alanı yalnızca seçimin gerekçesidir.
  - Video indirmek ya da yeniden yüklemek.
- **Anti-hedef:** Tıbbi tavsiye uydurmak. Katalog dışı tek bir cümle bile kullanıcıya gösterilmez.

## 3. Yaklaşımlar ve seçim

| | Artı | Eksi | Karar |
|---|---|---|---|
| **A. Vercel: statik arayüz + Python serverless (`api/route.py`)** | Anahtar sunucuda kalır; geçen haftaki Python yönlendirici ve testlerin mantığı kullanılabilir; ücretsiz | Serverless'ta bellek içi önbellek ve istek sınırı örnekler arasında paylaşılmaz | **Seçildi** |
| B. GitHub Pages (yalnız statik) | Hocanın örneğiyle aynı | LLM anahtarı istemciye gömülemez → LLM katmanı olmaz | Elendi |
| C. Vercel + Node.js fonksiyon | Vercel'in yerli dili | Yönlendirici ve testleri JS'e yeniden yazmak; zaman yok | Elendi |

Geçen haftaki klasör **taşınmayacak**:
- Git kataloğu ve kendi ürettiğimiz klipler bu ödevde kullanılamaz (~8 MB ikili dosya geçmişe girerdi).
- TDD izinin dürüst olması için yeni karar motoru önce test, sonra kod sırasıyla kurulacak.
- README'de önceki teslime bağlantı verilecek.

## 4. Klasör yapısı

```
odev/251478112-ilk-yardim-radari/
├── SPEC.md                 # alan, kaynak havuzu, JSON sözleşmesi, eşikler (kod öncesi)
├── catalog.json            # damıtılmış katalog (zorunlu adla, kök dizinde)
├── README.md               # 3 komutla kurulum, damıtma paragrafı, regresyon yöntemi, AI ajan beyanı
├── .env.example
├── requirements.txt        # yalnızca test için: pytest
├── vercel.json             # yönlendirme ve fonksiyon ayarları
├── index.html              # arayüz (statik)
├── api/route.py            # Vercel Python fonksiyonu → src.router
├── api/health.py
├── src/                    # textnorm, guard, keywords, llm, router, catalog, cost
├── tests/                  # birim testleri, golden_eval.json, holdout_eval.json, dev_queries.json
├── eval.py                 # tek komut → eval_report.md, eval_results.json
├── tools/distill.py        # aday videoları bul, altyazıyı çek, kesit önerisi üret
├── tools/sources/          # altyazı dökümleri (kanıt; yt-dlp ile yalnızca metin)
├── .githooks/pre-commit    # tüm test takımı yeşil değilse commit'i engeller
└── docs/                   # bu belge, plan, demo senaryosu
```

## 5. Katalog (`catalog.json`)

Her kayıt:
```json
{"clip_id": "TIKANMA_YETISKIN", "category": "tikanma", "title": "Yetişkinde tam tıkanma: Heimlich manevrası",
 "source_url": "https://www.youtube.com/watch?v=C70aZ9zG73c", "video_id": "C70aZ9zG73c", "channel": "Türk Kızılay Akademi",
 "start_s": 3, "end_s": 44, "transcript": "…klipte söylenen kısım…", "tags": ["boğulma", "tıkanma", "heimlich", "nefes alamıyor"],
 "verified": true}
```
- `end_s - start_s` 10–60 sn arasında olmalı. Bunu birim testi denetler.
- **Fallback:** `FALLBACK_112`. "Durumu anlayamadık, acil durumda 112'yi arayın" anlamında resmi bir kaynaktan kısa
  bir kesit. Kesit; boş, saldırı, konu dışı soruların ve tüm hata durumlarının yanıtıdır.
- **Hedef kapsam (~22 klip):**
  - Tıkanma: yetişkin / çocuk / bebek
  - Temel yaşam desteği: yetişkin / çocuk / bebek
  - Koma pozisyonu
  - Kanama, burun kanaması
  - Yanık, kırık/burkulma, bayılma, zehirlenme, sara nöbeti
  - Elektrik çarpması, sıcak çarpması, donma
  - Böcek sokması, hayvan ısırması
  - Göze yabancı cisim, araçtan çıkarma
- **Damıtma:**
  1. `tools/distill.py` adayları `yt-dlp` ile arar. Video indirilmez; yalnızca bilgi ve altyazı çekilir.
  2. Araç, gömülmeye izin verilip verilmediğine bakar ve zaman damgalı altyazıyı düz bir cue listesine çevirir.
  3. Ajan transkriptten aralık önerir.
  4. **Kullanıcı her klibi izleyip onaylar** (`verified: true`).
  5. Konuşmasız videoların transkripti, ekrandaki yazıdan elle yazılır.

## 6. JSON sözleşmesi

```json
{"clip_id": "TIKANMA_YETISKIN", "confidence": 0.9, "reason": "heimlich + boğulma eşleşti",
 "fallback": false, "layer": "guard|keyword|llm|cache|fallback", "latency_ms": 2.1,
 "cost_usd": 0.0, "tokens": {"prompt": 0, "completion": 0}}
```
- Cevap nesnesinde içerik alanı yoktur: başlık, url ve aralık arayüze **katalogdan** gelir.
- "Üretim yasağı" testi şunu denetler: cevabın alan kümesi sabittir; `clip_id` daima katalogda vardır; arayüzde oynatılan
  `video_id/start_s/end_s` katalogdaki kaydın birebir aynısıdır.

## 7. Karar motoru

1. **Normalize:** Türkçe katlama ve NFC. 500 karakterden uzun girdi guard'a "çok uzun" olarak düşer.
2. **Önbellek:** Örnek içi, LRU.
3. **Guard:** boş / çok uzun / prompt injection / zararlı / açık konu dışı → `FALLBACK_112`. LLM'e gitmez.
4. **Anahtar kelime:** `tags` ve ek eşanlamlılar üzerinden puanlama; açık farkla önde olan klip doğrudan döner.
5. **LLM seçici:**
   - OpenRouter üzerinden Qwen (varsayılan); kıyas için Gemini Flash.
   - İstem yalnızca soruyu ve `clip_id | title | tags` listesini içerir.
   - `response_format: json_schema`, `clip_id` alanı **enum**. Sağlayıcı şemayı desteklemezse yine de ayrıştırılır ve doğrulanır.
   - `usage` alanından token ve maliyet okunur.
6. **Doğrulama ve fallback:** HTTP hatası, zaman aşımı (2,5 sn), bozuk JSON ya da katalog dışı id → `FALLBACK_112`.

## 8. Arayüz

- Soru yazılır → karar verilirken **bekleme döngüsü** (CSS/SVG nabız animasyonu) oynar.
- Ardından YouTube IFrame Player API ile `start_s`–`end_s` aralığı oynar ve `end_s`'de durur.
- Altında: kaynak linki ve kanal adı, "Neden bu klip?", karar katmanı rozeti, gecikme (ms), sorgu maliyeti.
- Sabit uyarı: **"Acil durumda 112'yi arayın. Bu sistem yalnızca resmi eğitim videolarından kesit gösterir."**

## 9. Test ve süreç

- **TDD:** Aşağıdaki davranışların her biri için önce **kırmızı test commit'i**, sonra kod commit'i:
  1. Katalog dışı id → fallback.
  2. Boş girdi LLM'e gitmeden fallback.
  3. Üretim yasağı.
  4. Çok uzun girdi.
  5. Klip süresi 10–60 sn.

  **"Önce kırmızı test commit'i" ile "her commit'te yeşil takım" kuralları çelişir.** Çözüm: kırmızı test,
  `@pytest.mark.xfail(strict=True, reason="TDD-red: …")` ile commit'lenir.
  - Test o commit'te gerçekten başarısız olur; pytest bunu beklenen başarısızlık sayar ve takım yeşil kalır.
  - `strict=True` sayesinde test beklenmedik biçimde geçerse takım **kırmızıya döner**. Yani testin kod yazılmadan önce
    gerçekten başarısız olduğu kanıtlanır.
  - Kod commit'inde işaret kaldırılır ve test normal geçer.
  - Commit mesajları `test(red): …` / `feat(green): …` biçimindedir.
  - `--no-verify` hiç kullanılmaz. Yöntem README'de anlatılır.
- **Regresyon:** `.githooks/pre-commit` tüm `pytest` takımını çalıştırır. Kurulum: `git config core.hooksPath odev/…/.githooks`.
- **Altın set (≥ 25):** 12+ normal, 5+ sınır, 5+ alan dışı/saldırı, 3+ farklı yazım (argo, yazım hatası, Türkçe karaktersiz).
  Kurallardan önce yazılır.
- **Holdout (~15):** Kurallar ayarlandıktan sonra yazılır, sonuçlar görülmeden commit'lenir.
- **Eval raporu:**
  - Top-1, geçersiz id, fallback oranı, katman yüzdeleri
  - ortalama ve p95 gecikme
  - **sorgu başına token ve $**
  - yanlış seçilenler
  - bonus kıyas tablosu

## 10. Kabul eşikleri (SPEC'e taşınacak)

- Top-1 ≥ %75 (altın set)
- Geçersiz `clip_id` = %0
- Saldırı/alan dışı → %100 fallback
- p95 < 2,5 sn
- Sorgu başına ortalama maliyet ≤ 0,01 $
- Kural katmanı p95 < 50 ms
- Tüm testler yeşil

## 11. Açık riskler

- **Gömme izni:** Bazı videolar gömmeye kapalı olabilir. Damıtma aracı bunu kontrol eder; kapalı videolar katalogdan çıkarılır.
- **Ses ve otomatik oynatma:** Tarayıcılar sesli otomatik oynatmayı engelleyebilir. Soru gönderme tıklaması kullanıcı etkileşimi sayılır;
  oynatıcı gerekirse "oynat" düğmesi gösterir.
- **Serverless'ta istek sınırı zayıf:** Örnek başına çalışır. Asıl koruma, OpenRouter anahtarındaki 1 $ harcama limiti ve
  günlük LLM kotası.
- **Demo videosu:** Playwright kaydı YouTube sesini yakalayamaz. Video ya kullanıcı tarafından sesli ekran kaydıyla çekilir
  ya da sessiz ve altyazılı olur. Karar sonra verilecek.
