"""DrawSelect karar yönlendiricisi (Decision, not Generate)."""

from __future__ import annotations

import time
from typing import Any, Callable

from src.catalog import is_valid_clip, load_catalog

FALLBACK_CLIP_ID = "FALLBACK_01"

LLMClient = Callable[[str, dict[str, dict[str, Any]]], dict[str, Any] | str]


def _make_fallback(reason: str, started_at: float, confidence: float = 0.5) -> dict[str, Any]:
    return {
        "clip_id": FALLBACK_CLIP_ID,
        "confidence": round(confidence, 2),
        "reason": reason,
        "fallback": True,
        "layer": "fallback",
        "latency_ms": round((time.perf_counter() - started_at) * 1000, 2),
    }


def route(
    query: str,
    llm_client: LLMClient | None = None,
    catalog: dict[str, dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Kullanıcı sorusunu katalogdaki mevcut bir klip ID'sine yönlendirir."""
    started_at = time.perf_counter()
    cleaned = (query or "").strip()
    if not cleaned:
        return _make_fallback(
            "Boş veya yalnızca boşluk içeren girdi; LLM çağrısı yapılmadan güvenli fallback seçildi.",
            started_at,
            confidence=1.0,
        )

    cat = catalog if catalog is not None else load_catalog()

    if llm_client is not None:
        raw_decision = llm_client(cleaned, cat)
        if isinstance(raw_decision, dict):
            clip_id = raw_decision.get("clip_id")
            if is_valid_clip(clip_id, cat) and clip_id != FALLBACK_CLIP_ID:
                result = dict(raw_decision)
                result["latency_ms"] = round((time.perf_counter() - started_at) * 1000, 2)
                return result
        return _make_fallback(
            "Katalog dışı veya geçersiz klip kimliği tespit edildi; güvenli fallback seçildi.",
            started_at,
        )

    return _make_fallback("Uygun katalog eşleşmesi bulunamadı.", started_at)
