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


def decide(query, catalog, llm=None):
    started = time.perf_counter()
    if not isinstance(query, str) or not query.strip():
        return _fallback(catalog, "bos_girdi", started)
    return _fallback(catalog, "henuz_uygulanmadi", started)
