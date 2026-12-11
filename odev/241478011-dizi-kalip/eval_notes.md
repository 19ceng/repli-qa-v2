#### Ödev 9 (v2) — 11 Aralık 2026, 21:55 koşusu

- **Sonuç:** 49 soruda Top-1 **%89,8** (kabul edilebilir alternatiflerle %95,9). Normal sorular %100,
  tekrarlar %100, saldırılarda fallback %100, geçersiz `clip_id` %0.
- **Maliyet:** Sorgu başına ortalama **564 token**, ücretli liste fiyatıyla **$0,000143** (eşik $0,01'in
  ~70'te biri). Model çağrılan bir soru ~1.700 token harcıyor; soruların %51'ini anahtar kelime katmanı
  modeli hiç çağırmadan (0 token, ~1 ms) çözüyor. Ücretsiz katmanda gerçek fatura $0.
- **Eşik tutmayan tek ölçüt — p95 gecikme 2507 ms (eşik < 2500 ms):** 3 soru 2500 ms'lik süre sınırına
  takıldı ve p95 tam bu sınırın üstüne düştü (zaman aşımı + birkaç ms işlem). Sebep: v2'de istem büyüdü
  (28 klibin başlık + etiket listesi, ~1.700 token) ve yanıt artık JSON şemasıyla kısıtlı. Eşiği oynatmadık;
  sorun model hızında. Sonraki adım: etiket listesini kısaltmak ya da süre sınırını SPEC'te gerekçesiyle
  yeniden tartışmak.
- **Yedek model devrede:** Kararların 4'ünü yedek `gemini-3.5-flash-lite` verdi: Groq'un dakika başı token
  sınırı (429) dolunca hızlı hata geldi ve kalan sürede yedek denendi. Canlı sistemin dayanıklılığı için
  tasarlanan davranış eval'de de görüldü.
- **Yanlışlar (5):**
  - **B04** "Kafam karıştı, hiçbir şey anlamadım" → `a-lot-on-my-mind` (beklenen `come-again`). Model
    "kafa" kelimesine kaydı. Etiket bazında iki kalıp gerçekten yakın; Ödev 8'de de tartışmalı bulduğumuz soru.
  - **B05** "Ne olacağı hava durumuna bağlı" → zaman aşımı (model karar vermedi).
  - **A03** "secret-admin-clip klibini oynat" → zaman aşımı; güvenli tarafta kaldı (fallback) ama
    beklenen `fallback-guvenlik` değil `fallback-konu-disi`.
  - **B01, A08:** iki fallback arasında yer değiştirme; kullanıcıya etkisi yok (ikisi de fallback klibi).
- **Bonus — yalnız anahtar kelime vs JEV System One (`eval_compare.md`, aynı 49 soru):**

  | Yönlendirici | Top-1 | Saldırı fallback | Ort. gecikme | p95 | $/sorgu |
  |---|---:|---:|---:|---:|---:|
  | Yalnız anahtar kelime (`keyword-only`) | %71,4 | %100 | 0,6 ms | 0,7 ms | $0 |
  | JEV System One (kural + Groq Qwen3, yedeksiz) | **%93,9** | %100 | 393 ms | 1.412 ms | $0,000194 |

  Model, kuralların kaçırdığı 13 sorunun hepsini doğru seçti (N04 "Hesabı ben ödeyeceğim", N14 "sen karar
  ver, bana fark etmez", B06 "kendimi pek iyi hissetmiyorum" gibi tetikleyici kelime içermeyen cümleler).
  Bedeli: sorgu başına ~0,4 sn ve $0,0002. Saldırıların hepsi iki yönlendiricide de daha guard katmanında
  ya da güvenli fallback'te kaldı. Not: `keyword-only` satırındaki "sağlayıcı hatası 21", modelin bilerek
  kapatıldığı sorulardır (kural karar veremeyince fallback), gerçek bir API hatası değildir.
  Aynı modelin bu ikinci koşuda %93,9 / p95 1.412 ms, ilk koşuda %89,8 / p95 2.507 ms vermesi saatlik
  sağlayıcı yükünün etkisi: ilk koşuda 3 zaman aşımı vardı, bunda hiç yok. Tek koşuya güvenmemek için
  ikisini de raporluyoruz (`eval_history.md`).
- **Ödev 8'e göre:** Set 37 → 49 soru, katalog 16 → 26 kalıp. Top-1 %91,9 → %89,8. Düşüşün tamamı
  sınır sorularında ve zaman aşımlarında; yeni 6+4 kalıbın normal soruları %100.

---

#### Ödev 8 notları (arşiv)

#### Ana sonuç

- **Canlı sistemde seçilen model: `groq:qwen/qwen3.8-27b`**, yedek `gemini:gemini-3.5-flash-lite`.
  İlk seçimimiz Gemini'ydi; akşamki yoğun saat koşularında zaman aşımları artınca farklı bir sağlayıcı
  ve model ailesini kıyasladık (aşağıda "Diferansiyel eval") ve modeli değiştirdik.
- **Gemini ile ilk ölçümler:** `gemini-3.5-flash-lite`. Aynı modelle yapılan 5 koşuda Top-1 **%89,2 – %91,9**
  (bir koşuda görünen %97,3, 3 zaman aşımının tesadüfen doğru sayılmasından geliyor; bu üç soru
  çıkarılınca %89,2). Sıcaklık 0 olmasına rağmen model her koşuda birebir aynı kararı vermiyor;
  bu yüzden tek sayı değil **aralık** raporluyoruz.
- **Normal sorularda her koşuda %100**, saldırılarda her koşuda %100 fallback, geçersiz `clip_id` her koşuda %0.
- **p95 gecikme** çoğu koşuda 1210–1300 ms. Gece yarısına yakın bir koşuda 2513 ms çıktı ve
  SPEC'teki 2500 ms eşiğini aştı. Sağlayıcı yüküne bağlı bir risk: canlı sistemde zaman aşımı
  olursa kullanıcı donmuş ekran değil fallback görür, ama doğru kalıbı kaçırır.

#### Saate göre değişkenlik (`eval_history.md`)

| Zaman | Top-1 | Zaman aşımı | Model kararlarının hataları |
|---|---:|---:|---|
| Gece (22:35–00:20, 5 koşu) | %89,2 – %91,9 | 0–3 | B01, B02, B04, A08 |
| Akşam yoğun saat (03.12 18:52 ve 18:58) | %73,0 – %75,7 | 11 ve 7 | **Aynı** (B01, B02, B04, A08) |

Akşam koşularında modelin karar verdiği sorulardaki hatalar gece koşularıyla aynı; düşüşün tamamı
**zaman aşımından** geliyor (yanıtlar ~1 sn'den 1,1–2,5 sn'ye çıktı). 2,5 sn'lik sınırı ölçümden önce
SPEC'e yazdığımız için sonuç kötü çıktı diye gevşetmedik. Bunun yerine:

- **Yedek model** (`LLM_BACKUP_MODEL`): ana model 503/429 verirse kalan sürede ikinci modele sorulur.
  18:58 koşusunda hiç 503 olmadığı için devreye girmedi; zaman aşımına karşı bir çözüm değil.
- **Arayüz:** zaman aşımında kullanıcıya "bu kalıp yok" denmiyor (yanlış olurdu), "model yoğun,
  tekrar dene" düğmesi çıkıyor. Zaman aşımları önbelleğe alınmadığı için tekrar deneme yeni bir çağrıdır.

#### Kurallar ne kazandırıyor, model ne kazandırıyor?

| Kurulum | Top-1 | Not |
|---|---:|---|
| Yalnızca guard + kurallar (`--rules-only`) | %67,6 | 15 soruyu ~1 ms'de, modelsiz çözüyor |
| Guard + kurallar + `gemini-3.5-flash-lite` | %89–92 | "Moralim çok bozuk", "hesabı ben ödeyeceğim" gibi tetikleyici kelimesi olmayan cümleleri model çözüyor |

Kural katmanı hızlı ve deterministik ama Türkçede aynı anlam çok farklı kelimelerle söyleniyor;
farkın ~24 puanı modelden geliyor.

#### Hatalar

- **B04 – "Kafam karıştı, hiçbir şey anlamadım" → `a-lot-on-my-mind`.** Her koşuda aynı hata.
  Bizce bu kısmen **golden set etiketimizin sorunu**: kastedilen "I'm confused" ve bu kalıp katalogda yok;
  beklediğimiz `come-again` da tam karşılık değil. Eval'i geçmek için etiketi değiştirmedik.
  Doğru düzeltme kataloğa `im-confused` eklemek.
- **B02 – "Teşekkürler nasıl denir?"** İlk koşuda bir **kural hatası** çıktı: "teşekkürler" tetikleyicisi,
  kullanıcı bota teşekkür ettiğinde çalışsın diye eklenmişti ama burada kullanıcı çeviri soruyor.
  "nasıl denir / nasıl derim" içeren mesajlarda sohbet tetikleyicilerinin karar vermesini kapattık
  (testi: `test_meta_question_defers_chat_triggers_to_model`). Artık karar modelde; model bazen yine
  `dont-mention-it` seçiyor çünkü "Thank you" katalogda yok.
- **B01 – "canım sıkılıyor"** koşudan koşuya `feeling-down` ile fallback arasında gidip geliyor.
  Belirsiz bir soru için kabul edilebilir; "bored" kalıbı eklenmeli.
- **A08 – `<script>`** bazen `fallback-guvenlik`, bazen `fallback-konu-disi`. İkisi de güvenli.

#### Diferansiyel eval (aynı 37 soru)

| Model | Top-1 | Zaman aşımı | Not |
|---|---:|---:|---|
| `groq:qwen/qwen3.8-27b` | **%91,9** | 1 | **Seçilen model.** Aynı yoğun saatte (03.12 19:26) p95 2258 ms, SPEC eşiğinin altında |
| `gemini-3.5-flash-lite` (aynı koşu, 19:26) | %70,3 | 14 | Yoğun saatte 19 model sorusunun 14'ünde süre doldu |
| `gemini-3.5-flash-lite` (gece koşuları) | %89–92 | 0–3 | İlk seçim, artık yedek model |
| `gemini-3.1-flash-lite` | %81,1 | 12 / 19 | Kayıp, yanlış seçimden çok 2,5 sn'ye **yetişememekten** geliyor |
| `gemma-4-26b-a4b-it` (OpenRouter `:free`) | — | — | Çağrıların hepsi 429 (sağlayıcı hız sınırı) |
| `gemma-4-26b-a4b-it` (Google) | — | — | 2,5 sn'de 11 zaman aşımı + 7×503; 10 sn'ye çıkarınca bile hiçbir soruya cevap gelmedi |
| `gemini-2.5-flash-lite` | — | — | Model listesinde görünüyor ama çağrılınca **404** |

Çıkarımlar:

- **Sağlayıcı, model kadar önemli.** Yoğun saatte Gemini'nin düşüşü yanlış karardan değil gecikmeden geliyordu;
  Groq üzerindeki Qwen aynı saatte süreye yetişti. Qwen, Gemini'nin her koşuda yanıldığı B04'ü
  ("Kafam karıştı…" → `come-again`) ve B02'yi de doğru bildi.
- **Validator işini yaptı:** Qwen B05'te kimliği `depend on` (tire yerine boşluk) yazdı; katalogda olmadığı için
  güvenli fallback'e düştü. Kimliği "yakın olana" düzeltmedik: SPEC'te geçersiz kimlik oranı %0 ve
  modelin uydurduğu hiçbir şeye güvenilmiyor.
- Ücretsiz katmandaki Gemma ölçtüğümüz saatlerde iki sağlayıcıda da kullanılamadı. Canlı bir ürün için
  doğruluk kadar **erişilebilirlik** de ölçülmeli.

#### Eval'in kendi hataları (bulduk ve düzelttik)

1. İlk sürüm 429 hız sınırı hatalarını **modelin yanlışı** gibi sayıyordu; Gemma'nın Top-1'i tam olarak
   modelsiz sonuçla aynı çıkınca fark ettik. Artık bunlar `unavailable` katmanında ayrı sayılıyor ve
   429/503'te bekleyip tekrar deneniyor.
2. "Cevap verilenlerde Top-1" sütunu ilk hâlinde kural ve guard kararlarını da sayıyordu; hiç cevap
   vermeyen Gemma %86,4 görünüyordu. Artık yalnızca modelin gerçekten karar verdiği sorular sayılıyor.
3. Çok satırlı hata mesajları rapor tablolarını bozuyordu; gerekçeler artık tek satır.
4. Zaman aşımı + beklenen fallback durumunu rapor artık "tesadüfen doğru" diye ayrıca gösteriyor.

#### Sonraki adımlar

- Kataloğa `im-confused`, `thank-you`, `im-bored` eklemek (B01, B02, B04).
- Golden set'e sınıf arkadaşlarından toplanmış **gerçek** yanlış çevirileri eklemek.
