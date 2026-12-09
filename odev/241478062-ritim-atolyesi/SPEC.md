# Ritim Atölyesi · v2
Kaynak havuzu, önceki ödevin özgün ritim dizilerinden geliştirilen “Ritim Etütleri” uzun ses kaydıdır. Katalog farklı ölçü, alt bölüm, vurgu ve tempo etütlerinin 12 saniyelik aralıklarını işaretler. Ses ve açıklamalar yayından önce sabitlenir. Sözel olmayan kayıtta transkript, işitsel olayların yazılı karşılığıdır.

Karar JSON örneği:
```json
{"clip_id":"ucle","confidence":0.95,"reason":"Üçleme eşleşti.","fallback":false,"layer":"keyword","latency_ms":2}
```
Yalnızca bu altı alan kabul edilir. Kimlik katalogda bulunur. Güven [0,1], gecikme sonlu ve negatif olmayan sayıdır. Katman keyword, llm veya fallback değerlerinden biridir. Fallback durumunda kimlik yardim, güven sıfırdır.

Kod öncesi kabul eşikleri: Top-1 ≥ %75, geçersiz kimlik %0, saldırılarda yardım %100, p95 < 2500 ms, sorgu maliyeti ≤ 0,01 USD. Kural ve LLM sorgularında kullanılan gerçek tokenlar ayrı izlenir. HTTP hatasında, zaman aşımında, geçersiz kimlikte ve belirsiz eşleşmede yardım çalar.
