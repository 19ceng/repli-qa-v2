"""Tag-based keyword scoring over the catalog (System One stage 1: obvious matches skip the LLM)."""

from __future__ import annotations

import re
from functools import lru_cache

from src.catalog import Clip
from src.textnorm import normalize

MIN_SCORE = 2.0   # the top clip must reach this score
MIN_MARGIN = 1.0  # ...and lead the runner-up by at least this much


@lru_cache(maxsize=4096)
def _pattern(tag_norm: str) -> re.Pattern:
    return re.compile(r"\b" + re.escape(tag_norm))  # word start; suffixes allowed (bayildi -> bayildim)


def tag_weight(tag_norm: str) -> float:
    return float(len(tag_norm.split()))  # multi-word tags are more specific


def score(norm: str, catalog: dict[str, Clip]) -> list[tuple[str, float]]:
    results = []
    for order, clip in enumerate(catalog.values()):
        if clip.is_fallback:
            continue
        total = sum(tag_weight(t) for t in (normalize(x) for x in clip.tags) if t and _pattern(t).search(norm))
        if total > 0:
            results.append((clip.clip_id, total, order))
    results.sort(key=lambda r: (-r[1], r[2]))
    return [(cid, total) for cid, total, _ in results]


def matched_tags(norm: str, clip: Clip) -> list[str]:
    return [t for t in clip.tags if _pattern(normalize(t)).search(norm)]


def decide(scores: list[tuple[str, float]]) -> tuple[str, float] | None:
    if not scores:
        return None
    top_id, top = scores[0]
    second = scores[1][1] if len(scores) > 1 else 0.0
    if top < MIN_SCORE or top - second < MIN_MARGIN:
        return None
    return top_id, round(min(0.99, 0.6 + 0.4 * (top - second) / top), 2)
