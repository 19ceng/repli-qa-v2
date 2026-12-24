# Diferansiyel Eval — DrawSelect (`241478076-drawselect`)

- **Tarih:** 2026-12-10
- **Veri Seti:** `tests/golden_eval.json` (36 soru)

## Karşılaştırma Tablosu (Keyword-Only vs JEV System One Hibrit)

| Mod | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Maliyet | Durum |
|---|---:|---:|---:|---:|---|
| Yalnızca Keyword Router (`llm_client` kapalı) | %94.4 (34/36) | 0.44 ms | 0.75 ms | 0.00 USD | Ölçüldü |
| JEV System One Hibrit Router (Keyword + Canlı LLM) | Ölçülmedi | Ölçülmedi | Ölçülmedi | Ölçülmedi | `OPENROUTER_API_KEY` / `RUN_LIVE_DIFFERENTIAL_EVAL=true` yok |

## Not
- Gerçek `OPENROUTER_API_KEY` tanımlı olmadığı için hibrit LLM katmanı canlı API üzerinden çalıştırılmamıştır.
- Varsayımsal veya tahmini LLM Top-1 / token / maliyet değerleri yazılmamıştır.
