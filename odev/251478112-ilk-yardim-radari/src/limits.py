"""Protection for the public demo: per-client rate limit and a daily LLM call budget.

On serverless both live in one warm instance's memory (not shared across instances); the hard cap on
spending is the OpenRouter key's own credit limit.
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from src.llm import LLMError


class RateLimiter:
    def __init__(self, limit: int, window_s: float = 60.0, clock=time.monotonic):
        self.limit, self.window_s, self.clock = limit, window_s, clock
        self._events: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        if self.limit <= 0:
            return True
        now = self.clock()
        with self._lock:
            events = self._events[key]
            while events and now - events[0] >= self.window_s:
                events.popleft()
            if len(events) >= self.limit:
                return False
            events.append(now)
            return True


class BudgetedLLM:
    """After `daily_limit` calls in a UTC day, raises LLMError so the router falls back."""

    def __init__(self, inner, daily_limit: int, clock=time.time):
        self.inner, self.daily_limit, self.clock = inner, daily_limit, clock
        self._day, self._used = None, 0
        self._lock = threading.Lock()

    @property
    def model(self):
        return getattr(self.inner, "model", None)

    def remaining(self) -> int:
        with self._lock:
            self._roll()
            return max(0, self.daily_limit - self._used)

    def _roll(self) -> None:
        day = int(self.clock() // 86_400)
        if day != self._day:
            self._day, self._used = day, 0

    def choose(self, query, catalog) -> dict:
        with self._lock:
            self._roll()
            if self._used >= self.daily_limit:
                raise LLMError("Günlük LLM kotası doldu")
            self._used += 1
        return self.inner.choose(query, catalog)
