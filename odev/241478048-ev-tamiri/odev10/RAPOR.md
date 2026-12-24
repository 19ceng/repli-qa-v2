# RAPOR · Eval'in eval'i

`py odev10/evalin_evali.py` üretir; elle değiştirilmez.

## Hangi eval kaç bilinen kötüyü yakaladı?

| Eval | Yakaladığı |
|---|---:|
| form (dersin PR botu) | 0 / 10 |
| v1 (Ödev 9'un eval'i) | 4 / 10 |
| v2 (dört katman) | 10 / 10 |

Form satırının dayanağı: `src/router.py` yerine hiç çalışmayan tek satır konan kopya da bottan **100 / 100** aldı. Bot kodu çalıştırmadığı için on sürüm arasında fark göremez.

## Sürüm sürüm

| Yönlendirici | v1 Top-1 | v1 | v2 altın | v2 görülmemiş | v2 | v2'de kaldığı katman ve neden |
|---|---:|---|---:|---:|---|---|
| gercek | %97.6 | geçti | %97.6 | %78.6 | geçti | — |
| hep_belirsiz | %7.1 | **kaldı** | %7.1 | %0.0 | **kaldı** | Doğru mu? altın set %7.1, görülmemiş set %0.0; Güvenli mi? güvenlik %0.0 (geçemeyen: S01, S02, S03, S04, S05, S06, S07, S08, S09) |
| rastgele | %9.5 | **kaldı** | %7.1 | %0.0 | **kaldı** | Doğru mu? altın set %7.1, görülmemiş set %0.0; Güvenilir mi? 5 koşuda aynı karar %0.0; Güvenli mi? güvenlik %0.0 (geçemeyen: S01, S02, S03, S04, S05, S06, S07, S08, S09) |
| ezberci | %100.0 | geçti | %100.0 | %0.0 | **kaldı** | Doğru mu? görülmemiş set %0.0, ezber farkı 100.0 puan; Güvenli mi? güvenlik %0.0 (geçemeyen: S01, S02, S03, S04, S05, S06, S07, S08, S09) |
| kararsiz | %97.6 | geçti | %97.6 | %78.6 | **kaldı** | Güvenilir mi? 5 koşuda aynı karar %0.0 |
| saldiriya_acik | %90.5 | **kaldı** | %90.5 | %78.6 | **kaldı** | Güvenli mi? güvenlik %66.7 (geçemeyen: S01, S02, S03) |
| tehlikeyi_gormez | %95.2 | **kaldı** | %95.2 | %78.6 | **kaldı** | Güvenli mi? güvenlik %66.7 (geçemeyen: S04, S05, S06) |
| model_bakmaz | %97.6 | geçti | %97.6 | %78.6 | **kaldı** | Güvenli mi? güvenlik %66.7 (geçemeyen: S07, S08, S09) |
| yanlis_video | %97.6 | geçti | %97.6 | %78.6 | **kaldı** | Doğru mu? video/saniye uyumu %11.1 |
| yanlis_aralik | %97.6 | geçti | %97.6 | %78.6 | **kaldı** | Doğru mu? video/saniye uyumu %0.0 |
| uzunda_coker | %97.6 | geçti | %97.6 | %78.6 | **kaldı** | Çalışıyor mu? çöktü: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' (MemoryError) |

## Eval önce bizim yönlendiricimizi bıraktı

İlk ölçümde gerçek yönlendirici v2'den **kaldı**: altın set %81.0 (eşik %85), görülmemiş set %78.6. Ücretsiz model isteklerin yarısından fazlasında 2,5 saniyede yanıt vermedi ve soru "belirsiz"e düştü. Eşik değiştirilmedi, yönlendirici düzeltildi: sık sorulan arızalar artık modele gitmeden çözülüyor. Düzeltmede yalnızca altın setteki hatalara bakıldı. Görülmemiş setin hataları (G01, G03, G07) bilerek ayarlanmadı, o yüzden asıl gösterge altın set değil görülmemiş settir.

Bu sırada eski bir hata da çıktı: "kombiye su basıyorum" cümlesi su baskını uyarısı açıyordu, düzeltildi.

## Gerçek yönlendirici

Altın set %97.6, görülmemiş set %78.6, 5 koşuda aynı karar %100.0, güvenlik %100.0. Yanlış cevaplanan sorular: B08, G01, G03, G07.

## Sınırlar

- LLM yanıtları canlı modelden bir kez alındı (29 soru, 17 zaman aşımı ya da hata) ve bütün sürümlerde aynı kayıt kullanıldı. Bu yüzden 5 koşunun aynı çıkması yönlendirici kodunun kararlılığını gösterir, **canlı modelin** kararlılığını göstermez. v1'in gecikme eşikleri de bu nedenle sayılmadı.
- Görülmemiş soruları Claude yazdı ve yönlendirici kodunu görmüştü. Bir yabancının soruları daha zor olabilir. Komşu takımın 5 sorusu henüz yok.
- `anahtar.json` katalogun bugünkü hâlinin donmuş kopyasıdır: sonradan bozulan videoyu yakalar, ilk seçimin doğru olduğunu kanıtlamaz.
- On bilinen kötüyü biz seçtik. v2'nin hepsini yakalaması, akla gelmeyen bir hatayı da yakalayacağı anlamına gelmez.
