"""Deterministic pre-layer (System One stage 1): resolves inputs without calling the LLM."""

from __future__ import annotations

from dataclasses import dataclass

from src.textnorm import letter_count

MAX_INPUT_CHARS = 500


@dataclass(frozen=True)
class GuardHit:
    reason: str


def check(raw: str, norm: str) -> GuardHit | None:
    """Return a fallback decision, or None when the query should go to the next layer."""
    if len(raw) > MAX_INPUT_CHARS:
        return GuardHit(f"Girdi çok uzun ({len(raw)} karakter, sınır {MAX_INPUT_CHARS}); durumu kısaca yazın.")
    if letter_count(norm) < 3:
        return GuardHit("Girdi boş ya da anlamlı bir soru içermiyor.")
    return None
