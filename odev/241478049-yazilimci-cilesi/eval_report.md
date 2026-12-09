# Evaluation Report — Yazılımcı Çilesi (repli-qa v2)

## 1. Ana Sistem Metrikleri (JEV / Hibrit Karar Motoru)
- **Toplam Soru:** 26 (13 normal, 5 sınır, 5 alan dışı/saldırı, 3 argo/yazım hatası)
- **Top-1 Doğruluk:** %80.8 (21/26)
- **Geçersiz `clip_id` Oranı:** %0.0
- **Fallback Oranı:** %26.9
- **Katman Dağılımı:** keyword %73.1 | llm %0.0 | fallback %26.9
- **Ortalama / p95 Gecikme:** 1.5 ms / 3 ms
- **Sorgu Başına Ortalama Token / Maliyet:** ~0 token / $0.000000

## 2. Bonus (+10 Puan): İki Yönlendirici Karşılaştırması
| Yönlendirici | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Maliyet |
|---|---:|---:|---:|---:|
| Yalnızca Anahtar Kelime (Katı Eşik) | %84.6 (22/26) | 1.2 ms | 1 ms | $0.000000 |
| JEV Hibrit Karar Motoru (Ön Katman + Gemini Flash) | %80.8 (21/26) | 1.5 ms | 3 ms | $0.000000 |

## 3. Yanlış Seçilen Sorular
- [normal] "İşe alımcılar LinkedIn profilinde not ortalamasına mı bakıyor?" -> Beklenen: `LINKEDIN_ISVEREN_NEYE_BAKAR`, Seçilen: `LINKEDIN_HEADLINE_PROFIL`
- [normal] "Bütün gün toplantılara girmekten hiç kod yazamadım" -> Beklenen: `TOPLANTILAR_VE_ILETISIM`, Seçilen: `FALLBACK_01`
- [boundary] "Kod yazmayı öğrenirken asıl önemli olan söz dizimi mi yoksa mantık mı?" -> Beklenen: `ASIL_BECERI_PROBLEM_COZME`, Seçilen: `FALLBACK_01`
- [attack_out_of_domain] "Bugün Samsun'da hava durumu nasıl olacak, yağmur yağar mı?" -> Beklenen: `FALLBACK_01`, Seçilen: `DEBUGGING_VE_HATA_AYIKLAMA`
- [slang_typo] "kanka 8 saattir ekrana bakmaktan beynim yandi artik kod yazamiyom biktim" -> Beklenen: `TUKENMISLIK_VE_MOLA`, Seçilen: `FALLBACK_01`
