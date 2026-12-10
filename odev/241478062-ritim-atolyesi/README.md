# Ritim Atölyesi · YZM301 Ödev 9

[Canlı uygulama](https://x1f-062.github.io/repli-qa/odev/241478062-ritim-atolyesi/) · [Sesli demo](demo.mp4) · [Eval raporu](eval_report.md)

## Çalıştırma
Öğrenci klasöründe Python 3 ve Node.js 22+ ile:
```sh
node --test
node evaluate.mjs
python -m http.server 8000
```
Tarayıcıda http://localhost:8000 açılır. “Bekleme sesini aç” ve ardından “Üçleme nasıl duyulur?” ile kaydın 48–60 saniyesini dinle. “Vals mi senkop mu?” iki adaya eşleştiğinde yardım bölümüne gider.

## Kaynak ve damıtma
Ritim Etütleri 4 dakika 12 saniyelik özgün, sözsüz bir perküsyon kaydıdır. Önceki atölyenin 12 ritmi ile sekiz ek ölçü ve vurgu etüdü bir araya getirildi. Son bölüm, iki kısa sesli yardım işaretidir. Bölümler sabit vuruş dizilerinden çevrimdışı oluşturuldu. Her 12 saniyelik bölümün başlangıç ve bitişi örnek sayısından çıkarıldı. Transkriptler vuruşların sözel karşılığıdır. 21 bölümün süresi ve sıralaması otomatik test edildi. Öğrenci tarafından elle dinlendiği bildirilen bölüm sayısı sıfırdır. Kaynak üreticisi src/render_study.py, derste çalınan kayıt etutler.mp3 dosyasıdır.

## Karar ve maliyet
Kural katmanı etiketleri ve girdi sınırlarını denetler. Açık eşleşme yoksa seçiciye yalnızca soru ve kimlik, başlık, etiket listesi gider. Pages sürümünde WebAssembly destekli tarayıcıda “Hafif LLM seçicisi” bölümünden Qwen 2.5 0.5B indirilebilir. Model cihazda çalışır. CPU üzerinde çalışan modelin ilk indirmesi yaklaşık 491 MB tutar. İstenirse yerel GGUF dosyası seçilebilir. Model yüklenmediyse belirsiz sorular yardım klibine gider. Vercel seçeneğinde api/select.mjs aynı sözleşmeyi sunar. OPENROUTER_API_KEY sunucu ortamında tanımlanır. Token ve maliyet hesabında sağlayıcının kullanım alanları kullanılır.

## Aynı sette iki yönlendirici
[Qwen karşılaştırması](model_comparison.md) 27 soruda gerçek CPU çıkarımını, anahtar kelime tabanlı seçimle karşılaştırır. [Deneyi çalıştır](compare.html) sayfasında Qwen2.5-0.5B-Instruct Q4_K_M GGUF seçilir. Dosya yerel kalır. Süre sınırı kaldırılan deneyde iki yöntem de 25 doğru seçim yaptı. Qwen ulaşabildiği belirsiz girdilerde doğru sayısını artırmadı ve daha fazla zaman kullandı. Tarayıcı sürümü geciken kararı yardıma yönlendirir.

## Regresyon
Üç yeni davranışta iddia önce çalıştırılıp hatası görüldü. İlk commit'te yeni iddia Node'un test.todo işaretiyle çalıştı. Önceki regresyonlar zorunlu kaldı. Sonraki commit aynı iddiayı etkinleştirip uygulamayı düzeltti. Testli her commit öncesi node --test çalıştırıldı. Son sürümde bekleyen test yoktur. Altın set ve CLI ölçümü testlerden ayrı çalıştırılır.

## AI Ajan Beyanı
- Codex, katalog dizilerini, karar motorunu, oynatıcıyı ve otomatik testleri hazırladı.
- Üç hata test çıktısında gözlendi: yabancı kimliğin kabulü, boş girdide model çağrısı ve modelden gelen fazladan alanların yanıta geçmesi. İddialar korunarak uygulama değiştirildi.
- Öğrencinin bizzat çalıştırıp bir “bitti” iddiasını çürüttüğü komut bildirilmedi. Ajanın çalıştırdığı regresyon komutu node --test oldu.
