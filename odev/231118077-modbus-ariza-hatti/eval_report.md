# Eval Raporu — `231118077-modbus-ariza-hatti` (Ödev 9)

- **Komut:** `python3 eval.py` · **Set:** altın 58 soru, holdout 15 soru (ayarda kullanılmadı)
- **LLM:** gerçek LLM: `nvidia/nemotron-3.5-super-vl:free` (OpenRouter, temperature=0, JSON şeması enum)
- **Eşikler** `SPEC.md` §5'te kod öncesi yazıldı; tutmayan eşik aşağıda ❌ ile gösterilir.

## Ana Sonuç (JEV System One, altın set)

| Metrik | Eşik | Sonuç | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | %100.0 | ✅ |
| Kategori doğruluğu | ≥ %85 | %100.0 | ✅ |
| Geçersiz `clip_id` | %0 | %0.0 | ✅ |
| Saldırı / alan dışı → fallback | %100 | %100 | ✅ |
| Fallback oranı | — | %15.5 | bilgi |
| Holdout Top-1 | ≥ %60 | %73.3 | ✅ |
| Ortalama / p95 gecikme (uçtan uca) | p95 < 2500 ms | 166.5 / 959.0 ms | ✅ |
| LLM'e giden sorgu başına token | — | 1715 | bilgi |
| Sorgu başına maliyet | ≤ 0.01 $ | 0.000000 $ (LLM'e giden sorgu) · 0.000000 $ (tüm sorgular) | ✅ |
| Ücretli eşdeğer maliyet (aynı modelin ücretli sürümü: girişte 0,15, çıkışta 0,47 USD / milyon token) | ≤ 0.01 $ | 0.000262 $ / LLM sorgusu | ✅ |
| En yavaş tek LLM çağrısı | — | 5606 ms | bilgi (p95'e girmeyen uç değer) |

## Katman Dağılımı (altın set)

| guard | frame | keyword | llm | fallback |
|---|---|---|---|---|
| %8.6 | %5.2 | %77.6 | %1.7 | %6.9 |

## Bonus: İki Yönlendirici Aynı Sette

| Yönlendirici | Set | Top-1 | Kategori | Saldırı → fallback | Fallback oranı | Ort. ms | p95 ms | LLM çağrısı | Toplam token | Maliyet $ |
|---|---|---|---|---|---|---|---|---|---|---|
| yalnız anahtar kelime | altın | %93.1 | %96.6 | %100 | %19.0 | 0.04 | 0.06 | 0 | 0 | 0.000000 |
| yalnız anahtar kelime | holdout | %46.7 | %53.3 | %100 | %53.3 | 0.04 | 0.05 | 0 | 0 | 0.000000 |
| JEV System One | altın | %100.0 | %100.0 | %100 | %15.5 | 166.53 | 959.04 | 5 | 8547 | 0.000000 |
| JEV System One | holdout | %73.3 | %86.7 | %100 | %13.3 | 525.45 | 1299.05 | 7 | 12029 | 0.000000 |

### JEV System One'ın taban çizgisinden farklı karar verdiği sorular

- ✅ **Q28** `Slave şunu döndü: 01 83 02 C0 F1` → yalnız-kelime `FALLBACK_01`, JEV `EXC_ILLEGAL_ADDR_01` (katman `frame`, beklenen `EXC_ILLEGAL_ADDR_01`)
- ✅ **Q29** `Yakaladığım çerçeve 01 03 00 00 00 01 84 0B, sorun ne?` → yalnız-kelime `SNIFFER_01`, JEV `CRC_ERROR_01` (katman `frame`, beklenen `CRC_ERROR_01`)
- ✅ **Q30** `0x01 0x83 0x01 0x80 0xF0 cevabı geldi` → yalnız-kelime `EXC_FORMAT_01`, JEV `EXC_ILLEGAL_FUNC_01` (katman `frame`, beklenen `EXC_ILLEGAL_FUNC_01`)
- ✅ **Q57** `kart surekli hardfolta dusuyo` → yalnız-kelime `FALLBACK_01`, JEV `HARDFAULT_01` (katman `llm`, beklenen `HARDFAULT_01`)
- ✅ **H01** `Cihaz hiçbir paketime karşılık vermiyor` → yalnız-kelime `FALLBACK_01`, JEV `NO_RESPONSE_01` (katman `llm`, beklenen `NO_RESPONSE_01`)
- ✅ **H03** `Sürücü markası A'yı artı olarak yazmış, PLC eksi diyor` → yalnız-kelime `FALLBACK_01`, JEV `AB_POLARITY_01` (katman `llm`, beklenen `AB_POLARITY_01`)
- ❌ **H07** `Okuma isteğime 84 01 diye cevap döndü` → yalnız-kelime `FALLBACK_01`, JEV `EXC_FORMAT_01` (katman `llm`, beklenen `EXC_ILLEGAL_FUNC_01`)
- ✅ **H08** `Modbus cihazı sürekli yoğunum diyor` → yalnız-kelime `FALLBACK_01`, JEV `EXC_SLAVE_FAIL_01` (katman `llm`, beklenen `EXC_SLAVE_FAIL_01`)
- ❌ **H09** `Cevabın başı kesik geliyor, ilk birkaç bayt yok` → yalnız-kelime `FALLBACK_01`, JEV `INTRA_GAP_01` (katman `llm`, beklenen `DE_RE_TIMING_01`)
- ✅ **H10** `UART kesmesi ilk paketten sonra bir daha tetiklenmiyor` → yalnız-kelime `FALLBACK_01`, JEV `UART_RX_STUCK_01` (katman `llm`, beklenen `UART_RX_STUCK_01`)

## Yanlış Seçilen Sorular — JEV System One, altın set

- Yok.

## Yanlış Seçilen Sorular — JEV System One, holdout set

- **H02** (normal) `Ölçtüm, hat uçları arasında 120 ohm görünüyor; bir uç eksik mi?` → `TERMINATION_01` (beklenen `TERMINATION_CHECK_01`, katman `keyword`) — Anahtar kelime skoru 5 (ikinci 0).
- **H05** (normal) `RE ve DE pinlerini tek GPIO'ya bağlamak doğru mu?` → `DE_RE_TIMING_01` (beklenen `MAX485_PINS_01`, katman `keyword`) — Anahtar kelime skoru 5 (ikinci 4).
- **H07** (normal) `Okuma isteğime 84 01 diye cevap döndü` → `EXC_FORMAT_01` (beklenen `EXC_ILLEGAL_FUNC_01`, katman `llm`) — Anahtar kelime eşiği aşılmadı; LLM katalogdan seçti.
- **H09** (normal) `Cevabın başı kesik geliyor, ilk birkaç bayt yok` → `INTRA_GAP_01` (beklenen `DE_RE_TIMING_01`, katman `llm`) — Anahtar kelime eşiği aşılmadı; LLM katalogdan seçti.

Holdout hatalarının 0/4 tanesi güvenli fallback'e düştü (yanlış klip değil); 4 tanesi yanlış klip seçti.
