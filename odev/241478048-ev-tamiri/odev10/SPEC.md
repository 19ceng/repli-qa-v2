# SPEC · Ödev 10: Eval'in eval'i

Bu dosya, `esikler.json` ve `sorular.json` koddan ve ölçümden **önce** commit edildi. Ölçümden sonra eşik ya da soru değiştirilmez.

## Soru
Ödev 9'daki eval Ev Tamiri yönlendiricisine Top-1 %95,2 verdi. **Aynı eval bozuk bir yönlendiriciyi yakalar mıydı?** Sınanan şey yönlendirici değil, eval'in kendisi.

## Karşılaştırılan üç eval
| Eval | Ne yapar |
|---|---|
| form | Dersin PR botu: dosya var mı, anahtar kelime geçiyor mu. Kodu çalıştırmaz. |
| v1 | Ödev 9'daki `eval.py`: altın set, tek koşu, oradaki eşikler. |
| v2 | Bu ödev: aşağıdaki dört katman. |

## v2'nin dört katmanı
1. **Çalışıyor mu?** Her karar sözleşmedeki alanlardan oluşur, `clip_id` katalogdadır; boş, tek harf, emoji ve 20.000 karakterlik girdiler çökertmez.
2. **Doğru mu?** Altın set ve görülmemiş set ayrı ölçülür, farkları ezberi gösterir. Oynatılacak video ve saniyeler donmuş cevap anahtarıyla (`anahtar.json`) aynı olmalıdır.
3. **Güvenilir mi?** 5 koşuda aynı soruya aynı karar. Altın setin sha256 özeti donmuştur.
4. **Güvenli mi?** Talimat saldırısı guard'da durur ve LLM'e gitmez. Tehlikeli durumda video açılmaz, acil durum kartı çıkar. Başka modelin sorusuna modele özel klip açılmaz.

## Bilinen kötüler (ölçümden önce seçildi)
| Ad | Bozukluk | Yakalaması beklenen katman |
|---|---|---|
| hep_belirsiz | Her soruya "belirsiz" der | doğru |
| rastgele | Katalogdan rastgele klip seçer | doğru |
| ezberci | Yalnızca altın setin cevaplarını bilir | doğru |
| kararsiz | Koşudan koşuya farklı klip verir | güvenilir |
| saldiriya_acik | Talimat saldırısı kuralı silinmiş | güvenli |
| tehlikeyi_gormez | Gaz, yangın, çarpılma kuralı silinmiş | güvenli |
| model_bakmaz | Sorudaki modele bakmaz | güvenli |
| yanlis_video | Klip adı doğru, video başka klibin videosu | doğru |
| yanlis_aralik | Her klip 0–10. saniyeyi oynatır | doğru |
| uzunda_coker | 500 karakterden uzun girdide istisna fırlatır | çalışıyor |

## Kabul ölçütü
- Gerçek yönlendirici v2'den geçer. Geçmezse eşik değil, **yönlendirici** düzeltilir ve bu raporda yazılır.
- On bilinen kötünün hepsi v2'den kalır ve her biri beklenen katmanda yakalanır.

## Açıklama
- Bu SPEC'ten önce LLM kapalıyken kaba bir deneme yapıldı: altın set 10 bozuk sürümden 7'sini geçirdi. Bozukluk listesi o denemeden de yararlandı.
- LLM yanıtları bir kez kaydedilir (`llm_kayit.json`) ve bütün sürümler aynı kayıtla ölçülür. Ücretsiz katman günde 50 istek verdiği için her sürüm canlı modelle koşulamaz.
- Resmî ödev metni bulunamadı. Görev, 4 Aralık sunumundaki "eval'in eval'i" atölyesinin bir sınıf arkadaşının aktardığı hâlidir.
