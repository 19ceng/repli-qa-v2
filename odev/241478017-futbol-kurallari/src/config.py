"""Ortam değişkenlerinden yapılandırma. Anahtar yalnızca buradan okunur ve asla loglanmaz."""
from __future__ import annotations

import os
from dataclasses import dataclass, field


def _env_float(name: str, default: float, lo: float, hi: float) -> float:
    """Bozuk veya aralık dışı değerde varsayılana düş; exception fırlatma."""
    raw = os.environ.get(name)
    try:
        val = float(raw) if raw not in (None, "") else default
    except ValueError:
        return default
    return val if lo <= val <= hi else default


@dataclass(frozen=True)
class Settings:
    api_key: str | None = field(default=None, repr=False)  # repr dışı: print/log'a sızmaz
    model: str = "qwen/qwen-2.5-7b-instruct"
    timeout_ms: float = 2000.0
    llm_min_confidence: float = 0.5
    keyword_fast_threshold: float = 0.6
    keyword_min: float = 0.3
    max_input_chars: int = 2000

    @property
    def llm_enabled(self) -> bool:
        return bool(self.api_key)

    @classmethod
    def from_env(cls) -> "Settings":
        key = (os.environ.get("OPENROUTER_API_KEY") or "").strip()
        if key in ("", "your_key_here"):  # .env.example yer tutucusu anahtar sayılmaz
            key = None
        return cls(
            api_key=key,
            model=(os.environ.get("OPENROUTER_MODEL") or cls.model).strip(),
            timeout_ms=_env_float("TIMEOUT_MS", 2000.0, 100.0, 30000.0),
            llm_min_confidence=_env_float("LLM_MIN_CONFIDENCE", 0.5, 0.0, 1.0),
            keyword_fast_threshold=_env_float("KEYWORD_FAST_THRESHOLD", 0.6, 0.0, 1.01),
            keyword_min=_env_float("KEYWORD_MIN", 0.3, 0.0, 1.0),
        )
