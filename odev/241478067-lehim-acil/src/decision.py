"""Lehim Acil v2 karar katmanı: deterministik aşama -> hafif LLM seçici -> güvenli fallback."""

import json
import time
from pathlib import Path

CATALOG_PATH = Path(__file__).resolve().parent.parent / "catalog.json"
_DATA = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
CATALOG = {c["clip_id"]: c for c in _DATA["clips"]}
FALLBACK = _DATA["fallback_clip_id"]


def _result(clip_id, layer, reason, started, tokens=0, cost=0.0):
    return {
        "clip_id": clip_id,
        "layer": layer,
        "reason": reason,
        "latency_ms": round((time.perf_counter() - started) * 1000, 2),
        "tokens": tokens,
        "cost_usd": cost,
    }


def decide(query, selector=None):
    started = time.perf_counter()
    if selector is not None:
        try:
            answer = selector(query, CATALOG)
            clip_id = answer["clip_id"]
            if not isinstance(clip_id, str) or clip_id not in CATALOG:
                raise ValueError("katalog dışı clip_id")
            return _result(clip_id, "llm", "LLM seçimi.", started)
        except Exception:
            pass
    return _result(FALLBACK, "fallback", "Güvenli fallback.", started)
