# Katalog incelemesi · 10 Aralık 2026

550 soru ile ilk 24 kayıt metni, masaüstündeki Bebek kaynak dosyalarıyla karşılaştırıldı. WAV süresi ve 10–60 saniyelik oynatma aralığı otomatik test edildi. Türkçe Whisper base, WAV dosyalarını çevrimdışı yazıya döktü. Bu inceleme telaffuz ve içerik kaybı adaylarını bulmak içindir. Kaynak onayı, elle dinleme veya klinik doğrulama yerine geçmez.

| Ayrılan klip | Yeniden kontrol nedeni |
|---|---|
| S141 | Son cümle otomatik dökümde eksik |
| S279 | Zaman ifadesi belirsiz |
| S348 | Hafta sayısı belirsiz ve mevcut kaynak URL'si doğrudan HTTP kontrolünde 404 |
| S369 | Acil değerlendirme belirtilerinin telaffuzu belirsiz |
| S407 | Sesli/sessiz ayrımı belirsiz |
| S415 | Besin ögesi adı belirsiz |
| S420 | Zaman aralığı ve belirti adları belirsiz |

Bu WAV'lar geçmiş çalışmayı korumak için çalışma ağacında durur. Derleme yalnızca etkin katalogdaki dosyaları servis eder. S398 için AAP sayfasının içeriği web indeksinde doğrulandı, doğrudan HTTP kontrolü 404 verdi. S001 ve S520 için doğrudan erişim 403, S045 için zaman aşımı verdi. Bu bağlantıların oturumsuz tarayıcıda tekrar açılması ve kalan seslerin metinle elle karşılaştırılması gerekir. Yeni kaynak, transkript veya klinik onay eklenmedi.

Mevcut etkin kapsam 17 cevap ve bir fallback. 20 cevap eşiği için en az üç kayıt kaynak ve ses incelemesinden geçtikten sonra eklenmeli.

## Yeni kayıtlar

S141, S149 ve S415 için önceki WAV dosyaları katalogda yeniden kullanılmadı. Kaynaklar NHS, Sağlık Bakanlığı hastanesi ve Royal Berkshire NHS hasta bilgilendirmesidir. Metinler klinik öneri yerine profesyonelle görüşmeye yönlendirir. Yeni ses dosyaları macOS Yelda ile çevrimdışı oluşturuldu; süre ve WAV yapısı otomatik denetlendi. Klinik onay veya elle dinleme yapılmış gibi raporlanmadı. Etkin katalog: 20 cevap ve bir fallback.
