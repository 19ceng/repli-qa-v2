"""v2 decision engine: Stage 1 (deterministic) -> Stage 2 (LLM clip_id enum) -> safe fallback.

run(query) returns (contract, usage); decide(query) returns only the SPEC section 5 contract;
build_response(query) adds the catalog clip to embed. usage (tokens, $) is for the eval, not the API.
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from src import selector, stage1
from src.clips import FALLBACK_ID, clips_by_id, public_view

LLM_CONFIDENCE = 0.6  # fixed prior: the model is not asked to grade itself


def _fallback(reason: str) -> dict:
    return {"clip_id": FALLBACK_ID, "category": "fallback", "confidence": 0.0, "reason": reason, "layer": "fallback"}


def run(query, use_llm: bool = True) -> tuple[dict, dict]:
    """use_llm=False is the keyword-only router used as the baseline in `eval.py --compare`."""
    t0 = time.perf_counter()
    usage = selector.no_usage()
    result = stage1.check(query)
    if result is None and not use_llm:
        result = _fallback("Keyword-only router: no Stage 1 match; showing the safe fallback clip.")
    if result is None:
        catalog = list(clips_by_id().values())
        choice, note, usage = selector.select(query, catalog)
        if choice is None:
            result = _fallback(f"{note}; showing the safe fallback clip.")
        else:
            clip = clips_by_id()[choice["clip_id"]]
            result = {
                "clip_id": clip["clip_id"],
                "category": clip["category"],
                "confidence": LLM_CONFIDENCE,
                "reason": ("Stage 2 LLM: " + choice["reason"]).strip(),
                "layer": "llm",
            }
    if result["clip_id"] not in clips_by_id():  # last guard: never emit an unknown id
        result = _fallback("Invalid clip_id guard; showing the safe fallback clip.")
    result["reason"] = result["reason"][:200]
    result["confidence"] = float(result["confidence"])
    result["fallback"] = result["clip_id"] == FALLBACK_ID
    result["latency_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return result, usage


def decide(query) -> dict:
    return run(query)[0]


def build_response(query) -> dict:
    routing = decide(query)
    return {"routing": routing, "clip": public_view(clips_by_id()[routing["clip_id"]])}


if __name__ == "__main__":
    import json

    print(json.dumps(build_response(" ".join(sys.argv[1:])), ensure_ascii=False, indent=2))
