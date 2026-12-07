"""JEV System One karar motoru — TDD Adım 2 (katalog dışı clip_id ve LLM hata doğrulaması)."""
from __future__ import annotations

import time
from typing import Any

from .catalog import DEFAULT_CATALOG, Catalog, load_catalog
from .config import Settings
from .llm import LLMCaller, LLMResult, call_openrouter
from .normalize import normalize
from .validate import parse_llm_choice

MIN_ALNUM_CHARS = 2


def decide(
    question: Any,
    *,
    catalog: Catalog | None = None,
    settings: Settings | None = None,
    llm: LLMCaller | None = None,
    use_llm: bool | None = None,
) -> dict[str, Any]:
    """Soruya karşılık gelen hazır klibi seç; geçersiz LLM çıktısında güvenli fallback döndür."""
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
            "llm_status": "not_called",
            "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        }

    llm_status = "not_called"
    should_call = (use_llm is True) or (use_llm is None and (llm is not None or cfg.llm_enabled))
    if should_call:
        caller = llm or call_openrouter
        try:
            resp: LLMResult = caller(raw, cat, cfg)
        except TimeoutError:
            resp = LLMResult("timeout")
        except Exception:
            resp = LLMResult("network_error")

        if resp.status == "ok":
            parsed, vstatus = parse_llm_choice(resp.raw_text, cat, cfg.llm_min_confidence)
            if parsed is not None:
                cid = parsed["clip_id"]
                return dict(
                    parsed,
                    fallback=(cid == cat.fallback_clip_id),
                    layer="llm",
                    llm_status="ok",
                    latency_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                )
            llm_status = vstatus
        else:
            llm_status = resp.status
    elif use_llm is None and not cfg.llm_enabled:
        llm_status = "no_key"

    return {
        "clip_id": cat.fallback_clip_id,
        "confidence": 0.0,
        "reason": f"Güvenli fallback ({llm_status}).",
        "fallback": True,
        "layer": "fallback",
        "llm_status": llm_status,
        "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
    }
