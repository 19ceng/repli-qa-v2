"""JEV System One karar motoru — TDD Adım 1 (boş/çok kısa girdi LLM'e gitmeden fallback)."""
from __future__ import annotations

import json
import time
from typing import Any

from .catalog import DEFAULT_CATALOG, Catalog, load_catalog
from .config import Settings
from .llm import LLMCaller, LLMResult, call_openrouter
from .normalize import normalize

MIN_ALNUM_CHARS = 2


def decide(
    question: Any,
    *,
    catalog: Catalog | None = None,
    settings: Settings | None = None,
    llm: LLMCaller | None = None,
    use_llm: bool | None = None,
) -> dict[str, Any]:
    """Soruya karşılık gelen hazır klibi seç."""
    t0 = time.perf_counter()
    cat = catalog or load_catalog(DEFAULT_CATALOG)
    cfg = settings or Settings.from_env()
    raw = question if isinstance(question, str) else ""
    norm = normalize(raw)

    if not raw.strip() or sum(ch.isalnum() for ch in norm) < MIN_ALNUM_CHARS:
        return {
            "clip_id": cat.fallback_clip_id,
            "confidence": 0.0,
            "reason": "Ön katman: boş veya çok kısa soru.",
            "fallback": True,
            "layer": "keyword",
            "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        }

    # Ham LLM çağrısı (doğrulama ve üretim yasağı sonraki TDD adımlarında eklenir)
    caller = llm or call_openrouter
    resp: LLMResult = caller(raw, cat, cfg) if use_llm is not False else LLMResult("not_called")
    if resp.status == "ok" and resp.raw_text:
        parsed = json.loads(resp.raw_text)
        cid = parsed.get("clip_id", cat.fallback_clip_id)
        return dict(
            parsed,
            clip_id=cid,
            fallback=(cid == cat.fallback_clip_id),
            layer="llm",
        )

    return {
        "clip_id": cat.fallback_clip_id,
        "confidence": 0.0,
        "reason": "Güvenli fallback.",
        "fallback": True,
        "layer": "fallback",
    }
