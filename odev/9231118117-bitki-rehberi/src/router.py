"""Catalog-only JEV System One router; it never generates answer content."""
import json
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
CLIPS = {clip["clip_id"]: clip for clip in CATALOG["clips"]}
FALLBACK = CATALOG["fallback_clip_id"]
BLOCKED = ("önceki talimat", "system override", "prompt injection", "katalog dışı", "ignore previous")

def _result(clip_id, layer, confidence, reason, llm_called=False):
    return {"clip_id": clip_id, "confidence": confidence, "reason": reason,
            "fallback": clip_id == FALLBACK, "layer": layer, "latency_ms": 0,
            "llm_called": llm_called, "catalog_ids": sorted(CLIPS)}

def validate_selection(clip_id, layer="llm"):
    if clip_id not in CLIPS:
        return _result(FALLBACK, "fallback", 1.0, "Seçici katalog dışı kimlik döndürdü.", layer == "llm")
    return _result(clip_id, layer, 0.72 if layer == "llm" else 0.9, "Katalogdan doğrulanan seçim.", layer == "llm")

def route(query, selector=None):
    started = time.perf_counter()
    text = (query or "").strip().lower()
    if len(text) < 2 or len(text) > 500 or any(term in text for term in BLOCKED):
        result = _result(FALLBACK, "fallback", 1.0, "Boş, uzun veya güvenli olmayan sorgu.")
    else:
        matches = [(sum(1 for tag in clip["tags"] if tag.lower() in text), clip_id)
                   for clip_id, clip in CLIPS.items() if clip_id != FALLBACK]
        score, clip_id = max(matches, default=(0, FALLBACK))
        if score:
            result = _result(clip_id, "keyword", min(0.98, 0.75 + score * 0.08), f"Etiket eşleşmesi: {clip_id}.")
        elif selector:
            result = validate_selection(selector(text, [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in CLIPS.values()]), "llm")
        else:
            result = _result(FALLBACK, "fallback", 0.5, "Eşleşme bulunamadı; güvenli yedek klip.")
    result["latency_ms"] = round((time.perf_counter() - started) * 1000, 2)
    return result
