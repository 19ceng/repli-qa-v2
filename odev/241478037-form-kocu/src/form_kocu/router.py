"""Karar motoru (JEV System One tarzı): katalogdan klip SEÇER, hiçbir içerik üretmez."""
import copy
import time

FALLBACK_ID = "FALLBACK_01"
REASON_MAX = 140


def _result(clip_id, confidence, reason, layer, t0):
    return {
        "clip_id": clip_id,
        "confidence": round(float(confidence), 3),
        "reason": str(reason)[:REASON_MAX],
        "fallback": clip_id == FALLBACK_ID,
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
    }


def _fallback(reason, t0):
    return _result(FALLBACK_ID, 1.0, reason, "fallback", t0)


def route(query, catalog, llm=None):
    """Soruyu katalogdaki bir clip_id'ye eşler. Dönen nesne SPEC.md §4 sözleşmesidir."""
    t0 = time.perf_counter()
    q = (query or "").strip()
    if len(q) < 2:
        return _fallback("Boş veya çok kısa girdi; LLM'e gidilmedi.", t0)
    ids = {c["clip_id"] for c in catalog}
    choices = [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in catalog]
    pick = llm(q, choices)
    clip_id = pick.get("clip_id")
    if clip_id not in ids:
        return _fallback(f"LLM katalog dışı kimlik döndürdü ({str(clip_id)[:30]}); güvenli fallback.", t0)
    return _result(clip_id, pick.get("confidence", 0.5), pick.get("reason", ""), "llm", t0)


def serve(query, catalog, llm=None):
    """API'nin döndürdüğü nesne: SPEC §4 sözleşmesi + katalogdaki klip kaydının kopyası.

    Üretim yasağı burada uygulanır: LLM ne döndürürse döndürsün, dışarı yalnızca sözleşme
    alanları ve catalog.json'daki kaydın değiştirilmemiş kopyası çıkar.
    """
    decision = route(query, catalog, llm=llm)
    by_id = {c["clip_id"]: c for c in catalog}
    out = {k: decision[k] for k in ("clip_id", "confidence", "reason", "fallback", "layer", "latency_ms")}
    out["clip"] = copy.deepcopy(by_id[decision["clip_id"]])
    out["usage"] = decision.get("usage", {"prompt_tokens": 0, "completion_tokens": 0, "cost_usd": 0.0})
    return out
