"""LLM seçim doğrulayıcısı (SPEC §4)."""
from __future__ import annotations

import json
import math
import re
from typing import Any

from .catalog import Catalog

_CODE_FENCE = re.compile(r"^\s*```(?:json)?\s*\n(.*?)\n\s*```\s*$", re.DOTALL | re.IGNORECASE)
MAX_REASON_LEN = 200


def _valid_conf(val: Any) -> bool:
    return (
        isinstance(val, (int, float))
        and not isinstance(val, bool)
        and math.isfinite(val)
        and 0.0 <= float(val) <= 1.0
    )


def clean_reason(text: Any, default: str = "Katalogdan seçildi.") -> str:
    cleaned = " ".join(str(text).split()).strip()
    if not cleaned:
        return default
    return cleaned if len(cleaned) <= MAX_REASON_LEN else cleaned[: MAX_REASON_LEN - 1].rstrip() + "…"


def parse_llm_choice(
    raw_text: str | None,
    catalog: Catalog,
    min_confidence: float,
) -> tuple[dict[str, Any] | None, str]:
    """LLM çıktısını parse et ve katalog enum + güven aralığını denetle.

    Dönüş: (seçim sözlüğü | None, durum: ok | bad_json | invalid_choice | low_confidence).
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

    out = dict(data)
    out.update({
        "clip_id": cid,
        "confidence": conf_f,
        "reason": clean_reason(reason),
    })
    return out, "ok"
