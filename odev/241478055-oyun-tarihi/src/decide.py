"""Oyun Tarihi Arşivi — JEV System One karar motoru. Sözleşme: SPEC.md §3."""
import json
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
CLIPS = {c["clip_id"]: c for c in CATALOG["clips"]}
FALLBACK = "FALLBACK_01"


def _answer(clip_id, confidence, reason, layer, t0, tokens_in=0, tokens_out=0):
    return {
        "clip_id": clip_id,
        "confidence": round(max(0.0, min(1.0, float(confidence))), 2),
        "reason": reason[:160],
        "fallback": clip_id == FALLBACK,
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
        "tokens_in": int(tokens_in),
        "tokens_out": int(tokens_out),
    }


def decide(query, llm=None):
    t0 = time.perf_counter()
    if not (query or "").strip():
        return _answer(FALLBACK, 1.0, "Aşama 1: boş girdi", "fallback", t0)
    out = llm(query, 2.5) if llm else {}
    clip_id = out.get("clip_id")
    if clip_id not in CLIPS:
        return _answer(FALLBACK, 1.0, f"LLM katalog dışı clip_id döndürdü ({clip_id!r})", "fallback", t0,
                       out.get("tokens_in", 0), out.get("tokens_out", 0))
    return _answer(clip_id, out.get("confidence", 0.5), "llm seçimi", "llm", t0, out.get("tokens_in", 0), out.get("tokens_out", 0))
