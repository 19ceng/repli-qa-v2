"""Optional, explicitly enabled OpenRouter Qwen clip selector for comparison."""

import math
import os

import httpx
from dotenv import load_dotenv

from src.gemini_decision import ENV_FILE, INSTRUCTIONS, MAX_COST_USD, MAX_OUTPUT_TOKENS, compact_json, decision_request
from src.router import TIMEOUT_SECONDS, ModelReply, ProviderFailure, RequestBudgetExceeded, TokenUsage

QWEN_MODEL = "qwen/qwen3.8-flash"
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
# 10 December 2026, USD per million input/output tokens.
QWEN_PRICE_INPUT = 0.113
QWEN_PRICE_OUTPUT = 0.382


def estimate_qwen_cost(usage):
    # OpenRouter completion_tokens already includes reasoning tokens.
    return (usage.input_tokens * QWEN_PRICE_INPUT + usage.output_tokens * QWEN_PRICE_OUTPUT) / 1_000_000


class QwenDecision:
    model = QWEN_MODEL

    def __init__(self, api_key):
        self.api_key = api_key

    @classmethod
    def from_env(cls):
        load_dotenv(ENV_FILE, interpolate=False)
        key = os.getenv("OPENROUTER_API_KEY", "").strip()
        return cls(key) if key else None

    async def __call__(self, query, candidates):
        contents, schema = decision_request(query, candidates)
        body = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": INSTRUCTIONS},
                {"role": "user", "content": contents},
            ],
            "max_tokens": MAX_OUTPUT_TOKENS,
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "clip_selection", "strict": True, "schema": schema},
            },
            "provider": {
                "require_parameters": True, "allow_fallbacks": False,
                "max_price": {"prompt": QWEN_PRICE_INPUT, "completion": QWEN_PRICE_OUTPUT, "request": 0},
            },
        }
        input_ceiling = len(compact_json(body).encode("utf-8")) + 512
        if estimate_qwen_cost(TokenUsage(input_ceiling, MAX_OUTPUT_TOKENS, 0, 0)) > MAX_COST_USD:
            raise RequestBudgetExceeded

        async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS) as client:
            response = await client.post(
                OPENROUTER_URL, headers={"Authorization": "Bearer " + self.api_key}, json=body
            )
        if not response.is_success:
            raise ProviderFailure(response.status_code)
        payload = response.json()
        text = payload["choices"][0]["message"]["content"] or ""
        raw = payload.get("usage") or {}
        usage = None
        if type(raw.get("prompt_tokens")) is int and type(raw.get("completion_tokens")) is int:
            reasoning = raw.get("completion_tokens_details") or {}
            usage = TokenUsage(
                raw["prompt_tokens"], raw["completion_tokens"],
                reasoning.get("reasoning_tokens", 0) or 0, raw.get("total_tokens", 0),
            )
        cost = raw.get("cost")
        billed = cost if type(cost) in (int, float) and math.isfinite(cost) and cost >= 0 else None
        return ModelReply(text, usage, billed)
