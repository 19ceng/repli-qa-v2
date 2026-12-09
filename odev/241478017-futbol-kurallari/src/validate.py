"""LLM seçim doğrulayıcısı ve son çıktı sözleşme denetçisi (SPEC §4 — üretim yasağı)."""
from __future__ import annotations

import json
import math
import re
from typing import Any

from .catalog import Catalog

_CODE_FENCE = re.compile(r"^\s*```(?:json)?\s*\n(.*?)\n\s*```\s*$", re.DOTALL | re.IGNORECASE)
MAX_REASON_LEN = 200

DECISION_KEYS = frozenset({
    "clip_id",
    "confidence",
    "reason",
    "fallback",
    "layer",
    "latency_ms",
    "llm_status",
    "usage",
})
VALID_LAYERS = frozenset({"keyword", "llm", "fallback"})
VALID_LLM_STATUSES = frozenset({
    "not_called",
    "ok",
    "no_key",
    "timeout",
    "network_error",
    "rate_limited",
    "http_error",
    "bad_json",
    "invalid_choice",
    "low_confidence",
})


def _valid_conf(val: Any) -> bool:
    return (
        isinstance(val, (int, float))
        and not isinstance(val, bool)
        and math.isfinite(val)
        and 0.0 <= float(val) <= 1.0
    )


def clean_reason(text: Any, user_input: str = "", default: str = "Katalogdan seçildi.") -> str:
    """Tek satıra indir, 200 karakterle sınırla ve ham kullanıcı metnini yankılamasını önle."""
    cleaned = " ".join(str(text).split()).strip()
    raw_clean = " ".join(str(user_input).split()).strip()
    if len(raw_clean) >= 15 and raw_clean.lower() in cleaned.lower():
        cleaned = default
    if not cleaned:
        return default
    return cleaned if len(cleaned) <= MAX_REASON_LEN else cleaned[: MAX_REASON_LEN - 1].rstrip() + "…"


def parse_llm_choice(
    raw_text: str | None,
    catalog: Catalog,
    min_confidence: float,
    user_input: str = "",
) -> tuple[dict[str, Any] | None, str]:
    """LLM çıktısını parse et; yalnızca `(clip_id, confidence, reason)` alanlarını doğrula ve döndür.

    Üretim yasağı: LLM fazladan içerik alanı (`answer`, `transcript`, vb.) eklese bile burada atılır.
    """
    if not isinstance(raw_text, str) or not raw_text.strip():
        return None, "bad_json"

    candidate = raw_text.strip()
    fence = _CODE_FENCE.match(candidate)
    if fence:
        candidate = fence.group(1).strip()

    try:
        data = json.loads(candidate)
    except ValueError:
        return None, "bad_json"

    if not isinstance(data, dict):
        return None, "invalid_choice"

    cid = data.get("clip_id")
    conf = data.get("confidence")
    reason = data.get("reason")

    if not isinstance(cid, str) or cid not in catalog.ids:
        return None, "invalid_choice"
    if not _valid_conf(conf):
        return None, "invalid_choice"
    if not isinstance(reason, str) or not reason.strip():
        return None, "invalid_choice"

    conf_f = round(float(conf), 3)
    if cid != catalog.fallback_clip_id and conf_f < min_confidence:
        return None, "low_confidence"

    return {
        "clip_id": cid,
        "confidence": conf_f,
        "reason": clean_reason(reason, user_input=user_input),
    }, "ok"


def validate_decision(payload: Any, catalog: Catalog) -> list[str]:
    """Son karar nesnesinin SPEC §4 sözleşmesine ve üretim yasağına uyumunu denetle."""
    if not isinstance(payload, dict):
        return ["Karar dict değil."]
    keys = set(payload.keys())
    if keys != DECISION_KEYS:
        extra = sorted(keys - DECISION_KEYS)
        missing = sorted(DECISION_KEYS - keys)
        return [f"Alan kümesi uyumsuz (fazla={extra}, eksik={missing})"]

    errors: list[str] = []
    cid = payload["clip_id"]
    if not isinstance(cid, str) or cid not in catalog.ids:
        errors.append(f"Katalog dışı clip_id: {cid!r}")
    expected_fb = cid == catalog.fallback_clip_id
    if not isinstance(payload["fallback"], bool) or payload["fallback"] != expected_fb:
        errors.append("fallback alanı clip_id ile uyumsuz.")
    if not _valid_conf(payload["confidence"]):
        errors.append("Geçersiz confidence.")
    reason = payload["reason"]
    if not isinstance(reason, str) or not reason.strip() or len(reason) > MAX_REASON_LEN:
        errors.append("Geçersiz reason.")
    if payload["layer"] not in VALID_LAYERS:
        errors.append(f"Geçersiz layer: {payload['layer']!r}")
    if payload["llm_status"] not in VALID_LLM_STATUSES:
        errors.append(f"Geçersiz llm_status: {payload['llm_status']!r}")
    lat = payload["latency_ms"]
    if not isinstance(lat, (int, float)) or isinstance(lat, bool) or not math.isfinite(lat) or lat < 0:
        errors.append("Geçersiz latency_ms.")
    usage = payload["usage"]
    if not isinstance(usage, dict) or set(usage.keys()) != {"prompt_tokens", "completion_tokens", "cost_usd"}:
        errors.append("Geçersiz usage nesnesi.")
    return errors
