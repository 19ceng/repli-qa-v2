## Dürüstlük notları (elle yazıldı; rapora her koşuda eklenir)

- **%100 bir üst sınırdır, genelleme garantisi değil.** Altın seti ve klip etiketlerini aynı ekip, aynı gün yazdı. Etiketler bu sorulara göre ayarlanmamış olsa da (yalnız N04 regresyonunda etiket eklendi) aşırı uyum riski var. Görmediğimiz sorularda doğruluk daha düşük olacaktır.
- **A04 doğru sonuca yanlış sebeple ulaştı.** "Yarın hava kaç derece?" sorusunda Gemini geçerli JSON döndürmedi (`Gemini JSON değil`) ve sistem fallback'e düştü. Beklenen sonuç da fallback olduğu için doğru sayıldı; güvenli fallback burada işini yaptı ama LLM'in "NONE" demesiyle değil.
- **Canlıda gözlenen kesintiler.** Aynı gün `gemini-3.1-flash-lite` sürekli `503 high demand` verdi; 2.5 serisi yeni anahtarlara `404` döndü. Model zinciri bu yüzden eklendi (commit geçmişinde `test(red)` → `fix(green)`). Bu ölçümde istekler büyük olasılıkla zincirin ikinci modeline (`gemini-3.5-flash-lite`) düştü.
- **Maliyet bir üst sınırdır.** `gemini-3.5-flash-lite` fiyat sayfasında listelenmiyor; hesapta 3.5-flash fiyatı ($1.5 / $9 per 1M) kullanıldı. Ücretsiz katmanda gerçek fatura 0 $.
- **Gecikme sunucu tarafında ölçüldü.** Kullanıcıya ağ gidiş-dönüşü eklenir; arayüzde ikisi ayrı gösterilir. LLM'e giden sorularda tek tek 0,8–3,1 sn görüldü, yani LLM sorguları tek başına p95 < 2,5 sn eşiğini her zaman tutmuyor. Tüm set p95'i 1,9 sn.
