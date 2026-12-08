"""HTTP-facing logic shared by the Vercel functions (api/*.py) and the local dev server."""

from __future__ import annotations

import json

from src.catalog import load_catalog
from src.config import Settings, get_settings
from src.gemini import GeminiClient
from src.hedge import HedgedLLM
from src.limits import BudgetedLLM, RateLimiter
from src.llm import OpenRouterClient
from src.router import Router

MAX_BODY = 4 * 1024


def make_llm(s: Settings):
    """Both keys: free Gemini hedged by OpenRouter. One key: that provider. No key: rules only.
    LLM_PROVIDER=gemini|openrouter forces a single provider (used by the eval to compare them)."""
    gemini = GeminiClient(s.gemini_api_key, s.gemini_model, s.timeout_ms / 1000) if s.gemini_api_key else None
    openrouter = OpenRouterClient(s.api_key, s.model, s.timeout_ms / 1000) if s.api_key else None
    if s.llm_provider == "gemini":
        return gemini
    if s.llm_provider == "openrouter":
        return openrouter
    if gemini and openrouter:
        return HedgedLLM(gemini, openrouter, hedge_after_s=s.hedge_after_ms / 1000)
    return gemini or openrouter


class App:
    def __init__(self, llm=None, catalog=None, rate_limit_per_min: int = 0, llm_daily_budget: int = 0,
                 timeout_ms: int = 2500, api_key: str | None = None):
        if llm is not None and llm_daily_budget > 0:
            llm = BudgetedLLM(llm, llm_daily_budget)
        self.router = Router(catalog or load_catalog(), llm, timeout_ms=timeout_ms)
        self.limiter = RateLimiter(rate_limit_per_min)
        self._has_key = bool(api_key)  # the key itself is never stored here nor returned

    @classmethod
    def from_env(cls) -> "App":
        s = get_settings()
        return cls(llm=make_llm(s), rate_limit_per_min=s.rate_limit_per_min, llm_daily_budget=s.llm_daily_budget,
                   timeout_ms=s.timeout_ms, api_key=s.gemini_api_key or s.api_key)

    def handle_route(self, raw: bytes, client_ip: str) -> tuple[int, dict]:
        if len(raw) > MAX_BODY:
            return 413, {"error": "istek çok büyük"}
        if not self.limiter.allow(client_ip or "?"):
            return 429, {"error": "çok fazla istek; bir dakika sonra tekrar deneyin"}
        try:
            payload = json.loads(raw or b"null")
        except (json.JSONDecodeError, UnicodeDecodeError):
            return 400, {"error": "geçersiz JSON"}
        if not isinstance(payload, dict) or not isinstance(payload.get("query"), str):
            return 400, {"error": "'query' alanı (metin) gerekli"}
        return 200, self.router.route(payload["query"])

    def handle_health(self) -> tuple[int, dict]:
        llm = self.router.llm
        budget = getattr(llm, "remaining", None)
        return 200, {"llm": llm is not None, "model": self.router.model, "timeout_ms": self.router.timeout_ms,
                     "llm_budget_left": budget() if budget else None}
