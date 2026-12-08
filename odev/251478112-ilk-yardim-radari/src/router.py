"""JEV System One decision engine: picks a clip_id from the catalog, never generates content.

cache -> guard (deterministic) -> keyword (deterministic) -> LLM selector (enum-constrained) -> validation/fallback
"""

from __future__ import annotations

import re
import time
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout

from src import guard, keywords
from src.catalog import FALLBACK_ID, Clip
from src.llm import LLMError
from src.textnorm import normalize

# The decision object is a reference into the catalog, nothing else (no text answer, no media, no URL).
CONTRACT_KEYS = frozenset({"clip_id", "category", "confidence", "reason", "fallback", "layer",
                           "latency_ms", "cost_usd", "tokens"})
MAX_REASON_CHARS = 160  # a justification for the choice, never the answer itself
CACHE_SIZE = 512
_URL = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)
_POOL = ThreadPoolExecutor(max_workers=4, thread_name_prefix="llm")


def short_reason(text: str) -> str:
    text = _URL.sub("[bağlantı]", " ".join(str(text or "").split()))
    return text if len(text) <= MAX_REASON_CHARS else text[: MAX_REASON_CHARS - 1].rstrip() + "…"


class Router:
    def __init__(self, catalog: dict[str, Clip], llm=None, timeout_ms: int = 2500, use_cache: bool = True):
        self.catalog = catalog
        self.llm = llm
        self.timeout_ms = timeout_ms
        self.use_cache = use_cache
        self._cache: OrderedDict[str, dict] = OrderedDict()

    @property
    def model(self) -> str | None:
        return getattr(self.llm, "model", None)

    def clear_cache(self) -> None:
        self._cache.clear()

    def route(self, query) -> dict:
        t0 = time.perf_counter()
        text = query if isinstance(query, str) else ""
        norm = normalize(text[: guard.MAX_INPUT_CHARS + 1])
        cached = self._cache.get(norm) if self.use_cache and len(text) <= guard.MAX_INPUT_CHARS else None
        if cached is not None:
            # a repeated question costs nothing: same clip, no new LLM call
            return self._finish({**cached, "layer": "cache", "cost_usd": 0.0,
                                 "tokens": {"prompt": 0, "completion": 0}}, t0)
        decision, cacheable = self._decide(text, norm)
        result = self._finish(decision, t0)
        if self.use_cache and cacheable:
            self._cache[norm] = {k: v for k, v in result.items() if k != "latency_ms"}
            while len(self._cache) > CACHE_SIZE:
                self._cache.popitem(last=False)
        return result

    def _decide(self, text: str, norm: str) -> tuple[dict, bool]:
        hit = guard.check(text, norm)
        if hit:
            return self._make(FALLBACK_ID, 1.0, hit.reason, "guard"), True

        scores = keywords.score(norm, self.catalog)
        decided = keywords.decide(scores)
        if decided:
            clip_id, conf = decided
            tags = ", ".join(f"'{t}'" for t in keywords.matched_tags(norm, self.catalog[clip_id])[:3])
            return self._make(clip_id, conf, f"Etiketler eşleşti: {tags}.", "keyword"), True

        if self.llm is None:
            return self._fallback("LLM yapılandırılmadı"), True
        try:
            choice = _POOL.submit(self.llm.choose, text, self.catalog).result(timeout=self.timeout_ms / 1000)
        except FutureTimeout:
            return self._fallback(f"LLM {self.timeout_ms} ms içinde yanıt vermedi (zaman aşımı)"), False
        except LLMError as exc:
            return self._fallback(str(exc).rstrip(".")), False
        except Exception as exc:  # a client bug must never break the decision
            return self._fallback(f"LLM beklenmeyen hata: {type(exc).__name__}"), False

        cost = float(choice.get("cost_usd") or 0.0)
        tokens = choice.get("tokens") or {"prompt": 0, "completion": 0}
        clip_id = choice.get("clip_id")
        if clip_id not in self.catalog:
            return self._fallback(f"LLM katalog dışı bir id döndürdü ({str(clip_id)[:40]})", cost, tokens), False
        layer = "fallback" if clip_id == FALLBACK_ID else "llm"
        reason = f"LLM ({choice.get('model') or self.model}): {choice.get('reason') or 'bu klibi seçti'}"
        return self._make(clip_id, choice.get("confidence", 0.5), reason, layer, cost, tokens), True

    def _fallback(self, why: str, cost: float = 0.0, tokens: dict | None = None) -> dict:
        return self._make(FALLBACK_ID, 0.5, f"{why}; güvenli yedek klip oynatılıyor.", "fallback", cost, tokens)

    def _make(self, clip_id: str, confidence, reason: str, layer: str, cost: float = 0.0,
              tokens: dict | None = None) -> dict:
        try:
            conf = max(0.0, min(1.0, float(confidence)))
        except (TypeError, ValueError):
            conf = 0.5
        tokens = tokens or {}
        return {
            "clip_id": clip_id,
            "category": self.catalog[clip_id].category,  # read from the catalog, never from the LLM
            "confidence": round(conf, 2),
            "reason": short_reason(reason) or "Seçim gerekçesi yok.",
            "fallback": clip_id == FALLBACK_ID,
            "layer": layer,
            "cost_usd": round(float(cost), 8),
            "tokens": {"prompt": int(tokens.get("prompt") or 0), "completion": int(tokens.get("completion") or 0)},
        }

    @staticmethod
    def _finish(decision: dict, t0: float) -> dict:
        return {**decision, "latency_ms": round((time.perf_counter() - t0) * 1000, 2)}
