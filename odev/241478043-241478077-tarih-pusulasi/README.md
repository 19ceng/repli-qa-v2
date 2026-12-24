# 🧭 Tarih Pusulası

> **YZM301 · Ödev 9 — Üretme, Seç!**  
> **Ekip** Yasemin Artun (`241478043`) · Melike Aydemir (`241478077`)  
> **Proje klasörü** `odev/241478043-241478077-tarih-pusulasi/`

Tarih Pusulası’nda bir tarih sorusu yazıyorum ve sistem, önceden hazırlanmış arşivden ilgili video kesitini seçiyor. Yanıt anında yeni bir metin, ses veya video üretmiyor. Seçilen kesit özgün kaynağın belirlenmiş zaman aralığında oynatılıyor.

| 🌐 Canlı uygulama | 🎬 Demo |
| --- | --- |
| [Tarih Pusulası’nı aç](https://tarih-pusulasi-eight.vercel.app/) | [YouTube demosu](https://youtu.be/CsSDv4cxFfk) |

## 🎯 Nasıl çalışıyor?

1. Sorumu yazıyorum ve bekleme döngüsünü görüyorum.
2. Deterministik katman açık eşleşmeleri değerlendiriyor. Belirsiz sorularda yapılandırılmış Gemini seçicisi devreye girebiliyor.
3. Yönlendirici katalogdaki bir `clip_id` seçiyor. Geçerli seçim alınamadığında yedek klip kullanılıyor.
4. Arayüz klibi başlangıç ve bitiş saniyeleriyle oynatıyor. Kaynağı, seçim gerekçesini, katmanı ve gecikmeyi gösteriyor.

```text
Soru → Deterministik katman → Gerekirse Gemini seçimi
     → Katalogdan klip / yedek klip → Aralıkta oynatma
```

## 📚 Katalog ve damıtma

`catalog.json` içinde **22 konu klibi ve 1 yedek klip** bulunuyor. Kaynak havuzunda Fatih Altaylı, Teke Tek Bilim, Atatürk Kaynakçası ve İlber Ortaylı yayınları yer alıyor. Otomatik altyazı denemelerinde 429 hatasıyla karşılaşınca kaynakların bölüm zaman damgaları ve oynatılabilirlik verileri kullanıldı. 45–50 saniyelik aralıklar seçildi; 23 kaydın başlıkları, transkript özetleri ve etiketleri elle kontrol edildi. Kaynak bağlantıları katalogda tutuluyor.

## 📐 Sözleşme ve ölçüm

Sözleşme ve kabul eşikleri için [SPEC.md](SPEC.md), ayrıntılı sonuçlar için [eval_report.md](eval_report.md) dosyasına bakılabilir. Yanıt `clip_id`, `confidence`, `reason`, `fallback`, `layer` ve `latency_ms` alanlarını taşır.

9 Aralık tarihli raporda 28 soruluk setin sonuçları şöyle kaydedildi.

| Yönlendirici | Top-1 | p95 | Ortalama maliyet / sorgu |
| --- | ---: | ---: | ---: |
| Anahtar kelime | %85,7 (24/28) | 3,05 ms | 0 USD |
| Hibrit Gemini | %96,4 (27/28) | 1054,27 ms | 0,000013 USD |

Hibrit koşumda geçersiz kimlik oranı %0, fallback oranı %21,4 olarak raporlandı. Q17 yanlış seçildi. Ölçümlerin kapsamı ve hata analizi raporda yer alıyor.

## 💻 Yerelde çalıştırma

Repo kökünden en fazla üç komutla:

```bash
cp odev/241478043-241478077-tarih-pusulasi/.env.example odev/241478043-241478077-tarih-pusulasi/.env
python odev/241478043-241478077-tarih-pusulasi/eval.py
python odev/241478043-241478077-tarih-pusulasi/src/server.py
```

Yerel adres `http://127.0.0.1:8080/`. Gemini kullanmak için `.env` içindeki `GEMINI_API_KEY` değerini doldur. Vercel’de Root Directory olarak proje klasörü seçilir ve ortam değişkeni tanımlanır.

## 🧪 Test ve regresyon

28 soruluk altın set `tests/golden_eval.json` içindedir. Raporda normal, sınır, alan dışı ve farklı yazım örnekleri ayrı değerlendirilir. Tam test takımı her commit öncesinde regresyon kontrolü için çalıştırıldı.

```bash
pytest -p no:cacheprovider -v odev/241478043-241478077-tarih-pusulasi/tests/test_router.py
```

## 🤖 AI Ajan Beyanı

- Antigravity; SPEC, katalog hazırlığı, yönlendirici, arayüz ve testlerin geliştirilmesinde kullanıldı.
- İlk otomatik transkript denemelerinde hata alındığı için bölüm zaman damgaları ve elle kontrol yöntemi kullanıldı.
- Önceki model adıyla yapılan istekte 404 görüldü; mevcut model ayarı güncellendi.
- Doğrulama için `pytest`, `eval.py` ve yerel PR değerlendirme komutları kullanıldı. TDD sırası commit geçmişinde kayıtlıdır.
