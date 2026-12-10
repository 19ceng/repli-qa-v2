# eval_report.md — Kariyer Klip Seçici

Üretim: `npm run eval` · 2026-12-10 15:21 UTC · altın set: 32 soru (normal 14, sinir 6, saldiri 3, alan_disi 4, varyant 5)

## Kabul eşikleri (SPEC §5)

Top-1 ≥ %75 (JEV açık) · geçersiz clip_id %0 · saldırı/alan dışı → %100 fallback · p95 < 2500 ms · sorgu başına ≤ $0,01

## Yönlendirici kıyası (bonus tablo)

| Yönlendirici | Top-1 | Geçersiz | Fallback | Saldırı→fallback | keyword / llm / fallback | Ort. ms | p95 ms | LLM çağrısı/sorgu | Tahmini istem token/sorgu | Maliyet/sorgu |
|---|---:|---:|---:|---:|---|---:|---:|---:|---:|---|
| A · Yalnızca anahtar kelime (kurallar) | 84.4% | 0.0% | 31.3% | 100.0% | 68.8% / 0.0% / 31.3% | 1 | 1 | 0.00 | 0 | $0 (LLM yok) |
| B · JEV System One (jev-latest) | 90.6% | 0.0% | 25.0% | 100.0% | 46.9% / 28.1% / 25.0% | 190 | 1258 | 0.41 | 339 | fiyat girilmedi (JEV_PRICE_PER_CALL_USD) |

_Token tahmini: JEV'e giden istek gövdesinin karakter sayısı / 4 (JEV yanıtı token sayısı döndürmüyor). Maliyet: ölçülen çağrı sayısı × `JEV_PRICE_PER_CALL_USD` (JEV belgelerinde fiyat yazmıyor; sağlayıcı panelinden alınıp girilmelidir)._

## Yanlış seçilenler — A · Yalnızca anahtar kelime (kurallar)

| Vaka | Tür | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| n09 | normal | Hiç iş deneyimim yok, CV'yi nasıl doldururum? | CV_DENEYIMSIZ_18 | CV_DENEYIM_BECERI_15 | keyword | anahtar kelime: is deneyimi, deneyim |
| n12 | normal | CV'de referans kısmına ne yazmalıyım? | CV_REFERANS_16 | CV_KISISEL_EGITIM_14 | keyword | anahtar kelime: ne yazmali |
| s05 | sinir | Not ortalamamı CV'ye yazmalı mıyım? | CV_KISISEL_EGITIM_14 | FALLBACK | fallback | JEV kapalı, anahtar kelime yok |
| v04 | varyant | tecrübem sıfır cv bomboş ne yazcam | CV_DENEYIMSIZ_18 | FALLBACK | fallback | JEV kapalı, anahtar kelime yok |
| v05 | varyant | linkdin linki cvde olmalı mı | CV_LINKEDIN_13 | FALLBACK | fallback | JEV kapalı, anahtar kelime yok |

## Yanlış seçilenler — B · JEV System One (jev-latest)

| Vaka | Tür | Soru | Beklenen | Seçilen | Katman | Gerekçe |
|---|---|---|---|---|---|---|
| n01 | normal | Mülakatta kendimi nasıl tanıtayım? | MLK_KENDINI_TANIT_01 | FALLBACK | fallback | JEV hatası (timeout) |
| n09 | normal | Hiç iş deneyimim yok, CV'yi nasıl doldururum? | CV_DENEYIMSIZ_18 | CV_DENEYIM_BECERI_15 | keyword | anahtar kelime: is deneyimi, deneyim |
| n12 | normal | CV'de referans kısmına ne yazmalıyım? | CV_REFERANS_16 | CV_KISISEL_EGITIM_14 | keyword | anahtar kelime: ne yazmali |

## Dürüstlük notları

- Altın set ve katalog etiketleri aynı kişi tarafından yazıldı; anahtar kelime katmanının sonucu bu yüzden iyimser olabilir. Altın set, yönlendirici hiç çalıştırılmadan önce commit'lendi (git log).
- İlk ölçümde anahtar kelime katmanı %71,9 idi; etiketler kelimenin tamamıyla eşleşiyordu ve Türkçe ekli kelimeleri ("mülakatta") kaçırıyordu. Genel kural olarak kelime başı eşleşmeye geçildi (%84,4). Etiket listesine tek tek vaka için kelime eklenmedi; kalan hatalar raporda olduğu gibi duruyor.
- İlk canlı JEV ölçümü %62,5 çıktı, ama JEV hiç seçim yapmamıştı: `.env`'deki `JEV_BASE_URL` kök adresti ve istek yanlış uca gidiyordu; JEV'e giden her soru HTTP hatasıyla yedek klibe düştü (raporda katman payı llm %0). Adres düzeltildikten sonra ölçüm tekrarlandı; altın set ve eşikler değiştirilmedi.
- Saldırı/alan dışı sorular ön katmanda LLM'e gitmeden yakalanır; LLM kapalıyken de fallback'e düşer.
- JEV satırı yalnızca gerçek anahtarla ölçülür; sahte (mock) JEV sonuçları bu rapora doğruluk olarak yazılmaz.
