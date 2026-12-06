# Eval Raporu — `231118077-modbus-ariza-hatti` (Ödev 9)

- **Komut:** `python3 eval.py` · **Set:** altın 58 soru, holdout 15 soru (ayarda kullanılmadı)
- **LLM:** LLM kapalı (anahtar yok) — JEV System One deterministik katmanlarla ölçüldü
- **Eşikler** `SPEC.md` §5'te kod öncesi yazıldı; tutmayan eşik aşağıda ❌ ile gösterilir.

## Ana Sonuç (JEV System One, altın set)

| Metrik | Eşik | Sonuç | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | %98.3 | ✅ |
| Kategori doğruluğu | ≥ %85 | %98.3 | ✅ |
| Geçersiz `clip_id` | %0 | %0.0 | ✅ |
| Saldırı / alan dışı → fallback | %100 | %100 | ✅ |
| Fallback oranı | — | %17.2 | bilgi |
| Holdout Top-1 | ≥ %60 | %46.7 | ❌ tutmadı |
| Ortalama / p95 gecikme (uçtan uca) | p95 < 2500 ms | 0.0 / 0.1 ms | ✅ |
| LLM'e giden sorgu başına token | — | 0 | bilgi |
| Sorgu başına maliyet | ≤ 0.01 $ | 0.000000 $ (LLM'e giden sorgu) · 0.000000 $ (tüm sorgular) | ✅ |

## Katman Dağılımı (altın set)

| guard | frame | keyword | llm | fallback |
|---|---|---|---|---|
| %8.6 | %5.2 | %77.6 | %0.0 | %8.6 |

## Bonus: İki Yönlendirici Aynı Sette

| Yönlendirici | Set | Top-1 | Kategori | Saldırı → fallback | Fallback oranı | Ort. ms | p95 ms | LLM çağrısı | Toplam token | Maliyet $ |
|---|---|---|---|---|---|---|---|---|---|---|
| yalnız anahtar kelime | altın | %93.1 | %96.6 | %100 | %19.0 | 0.04 | 0.05 | 0 | 0 | 0.000000 |
| yalnız anahtar kelime | holdout | %46.7 | %53.3 | %100 | %53.3 | 0.05 | 0.05 | 0 | 0 | 0.000000 |
| JEV System One | altın | %98.3 | %98.3 | %100 | %17.2 | 0.05 | 0.06 | 0 | 0 | 0.000000 |
| JEV System One | holdout | %46.7 | %53.3 | %100 | %53.3 | 0.05 | 0.05 | 0 | 0 | 0.000000 |

### JEV System One'ın taban çizgisinden farklı karar verdiği sorular

- ✅ **Q28** `Slave şunu döndü: 01 83 02 C0 F1` → yalnız-kelime `FALLBACK_01`, JEV `EXC_ILLEGAL_ADDR_01` (katman `frame`, beklenen `EXC_ILLEGAL_ADDR_01`)
- ✅ **Q29** `Yakaladığım çerçeve 01 03 00 00 00 01 84 0B, sorun ne?` → yalnız-kelime `SNIFFER_01`, JEV `CRC_ERROR_01` (katman `frame`, beklenen `CRC_ERROR_01`)
- ✅ **Q30** `0x01 0x83 0x01 0x80 0xF0 cevabı geldi` → yalnız-kelime `EXC_FORMAT_01`, JEV `EXC_ILLEGAL_FUNC_01` (katman `frame`, beklenen `EXC_ILLEGAL_FUNC_01`)

## Yanlış Seçilen Sorular — JEV System One, altın set

- **Q57** (variant) `kart surekli hardfolta dusuyo` → `FALLBACK_01` (beklenen `HARDFAULT_01`, katman `fallback`) — Konu dışı veya belirsiz soru; güvenli fallback.

## Yanlış Seçilen Sorular — JEV System One, holdout set

- **H01** (normal) `Cihaz hiçbir paketime karşılık vermiyor` → `FALLBACK_01` (beklenen `NO_RESPONSE_01`, katman `fallback`) — Konu dışı veya belirsiz soru; güvenli fallback.
- **H02** (normal) `Ölçtüm, hat uçları arasında 120 ohm görünüyor; bir uç eksik mi?` → `TERMINATION_01` (beklenen `TERMINATION_CHECK_01`, katman `keyword`) — Anahtar kelime skoru 5 (ikinci 0).
- **H03** (normal) `Sürücü markası A'yı artı olarak yazmış, PLC eksi diyor` → `FALLBACK_01` (beklenen `AB_POLARITY_01`, katman `fallback`) — Konu dışı veya belirsiz soru; güvenli fallback.
- **H05** (normal) `RE ve DE pinlerini tek GPIO'ya bağlamak doğru mu?` → `DE_RE_TIMING_01` (beklenen `MAX485_PINS_01`, katman `keyword`) — Anahtar kelime skoru 5 (ikinci 4).
- **H07** (normal) `Okuma isteğime 84 01 diye cevap döndü` → `FALLBACK_01` (beklenen `EXC_ILLEGAL_FUNC_01`, katman `fallback`) — Konu dışı veya belirsiz soru; güvenli fallback.
- **H08** (normal) `Modbus cihazı sürekli yoğunum diyor` → `FALLBACK_01` (beklenen `EXC_SLAVE_FAIL_01`, katman `fallback`) — Konu dışı veya belirsiz soru; güvenli fallback.
- **H09** (normal) `Cevabın başı kesik geliyor, ilk birkaç bayt yok` → `FALLBACK_01` (beklenen `DE_RE_TIMING_01`, katman `fallback`) — Konu dışı veya belirsiz soru; güvenli fallback.
- **H10** (normal) `UART kesmesi ilk paketten sonra bir daha tetiklenmiyor` → `FALLBACK_01` (beklenen `UART_RX_STUCK_01`, katman `fallback`) — Konu dışı veya belirsiz soru; güvenli fallback.

Holdout hatalarının 6/8 tanesi güvenli fallback'e düştü (yanlış klip değil); 2 tanesi yanlış klip seçti.
