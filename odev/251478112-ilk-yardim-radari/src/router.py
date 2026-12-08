"""JEV System One decision engine: picks a clip_id from the catalog, never generates content."""

from __future__ import annotations

import time

from src import guard
from src.catalog import FALLBACK_ID, Clip
from src.textnorm import normalize


class Router:
    def __init__(self, catalog: dict[str, Clip], llm=None, timeout_ms: int = 2500):
        self.catalog = catalog
        self.llm = llm
        self.timeout_ms = timeout_ms

    def route(self, query) -> dict:
        t0 = time.perf_counter()
        decision = self._decide(query if isinstance(query, str) else "")
        return {**decision, "latency_ms": round((time.perf_counter() - t0) * 1000, 2)}

    def _decide(self, text: str) -> dict:
        hit = guard.check(text, normalize(text))
        if hit:
            return self._make(FALLBACK_ID, 1.0, hit.reason, "guard")
        if self.llm is None:
            return self._fallback("LLM yapılandırılmadı")
        choice = self.llm.choose(text, self.catalog)
        clip_id = choice.get("clip_id")
        if clip_id not in self.catalog:
            return self._fallback(f"LLM katalog dışı bir id döndürdü ({str(clip_id)[:40]})")
        return self._make(clip_id, choice.get("confidence", 0.5), choice.get("reason") or "LLM bu klibi seçti.", "llm")

    def _fallback(self, why: str) -> dict:
        return self._make(FALLBACK_ID, 0.5, f"{why}; güvenli yedek klip oynatılıyor.", "fallback")

    def _make(self, clip_id: str, confidence: float, reason: str, layer: str) -> dict:
        return {
            "clip_id": clip_id,
            "confidence": round(float(confidence), 2),
            "reason": reason,
            "fallback": clip_id == FALLBACK_ID,
            "layer": layer,
            "cost_usd": 0.0,
            "tokens": {"prompt": 0, "completion": 0},
        }
