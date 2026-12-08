"""Dolandırıcılık Radarı karar motoru (JEV System One).

Hiçbir içerik üretmez: her zaman catalog.json'daki bir clip_id seçer.
"""
import time

ALLOWED_KEYS = ("clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "tokens", "cost_usd")


def _result(clip_id, confidence, reason, layer, started, catalog, tokens=None, cost=0.0):
    return {
        "clip_id": clip_id,
        "confidence": round(max(0.0, min(1.0, float(confidence))), 2),
        "reason": str(reason)[:160],
        "fallback": clip_id == catalog["fallback_clip_id"],
        "layer": layer,
        "latency_ms": int((time.perf_counter() - started) * 1000),
        "tokens": tokens or {"input": 0, "output": 0},
        "cost_usd": round(float(cost), 6),
    }


def _fallback(catalog, reason, started, tokens=None, cost=0.0):
    return _result(catalog["fallback_clip_id"], 0.0, reason, "fallback", started, catalog, tokens, cost)


LLM_MIN_CONFIDENCE = 0.5


def llm_choices(catalog):
    """LLM'e giden tek bilgi: clip_id + title + tags (SPEC §5). Fallback klibi de seçilebilir."""
    return [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in catalog["clips"]]


def _ask_llm(query, catalog, llm, started):
    if llm is None:
        return _fallback(catalog, "llm_yok", started)
    answer = llm(query, llm_choices(catalog))
    tokens = answer.get("tokens") or {"input": 0, "output": 0}
    cost = answer.get("cost_usd", 0.0)
    cid = answer.get("clip_id")
    valid = {c["clip_id"] for c in catalog["clips"]}
    if cid not in valid:
        return _fallback(catalog, "katalog_disi_clip_id", started, tokens, cost)
    if cid == catalog["fallback_clip_id"]:
        return _fallback(catalog, "llm_emin_degil", started, tokens, cost)
    conf = float(answer.get("confidence", 0))
    if conf < LLM_MIN_CONFIDENCE:
        return _fallback(catalog, "llm_dusuk_guven", started, tokens, cost)
    return _result(cid, conf, answer.get("reason", ""), "llm", started, catalog, tokens, cost)


def decide(query, catalog, llm=None):
    started = time.perf_counter()
    if not isinstance(query, str) or not query.strip():
        return _fallback(catalog, "bos_girdi", started)
    return _ask_llm(query, catalog, llm, started)
