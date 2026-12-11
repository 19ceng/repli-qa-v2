import asyncio
import json
import os
from contextlib import asynccontextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from google.genai import types

from src.gemini_decision import DEFAULT_MODEL, MAX_COST_USD, GeminiDecision, estimate_usage_cost
from src.router import FALLBACK_ID, Router, TokenUsage


@pytest.mark.parametrize(("model", "thinking"), [
    (DEFAULT_MODEL, types.ThinkingLevel.LOW),
    ("gemini-3.5-flash-lite", types.ThinkingLevel.MINIMAL),
])
def test_sdk_adapter_sends_selection_only_and_records_usage(monkeypatch, model, thinking):
    response = SimpleNamespace(
        text='{"clip_id":"goz-cizimi","confidence":0.94}',
        usage_metadata=types.GenerateContentResponseUsageMetadata(
            prompt_token_count=800, candidates_token_count=30, thoughts_token_count=3,
            total_token_count=833,
        ),
    )
    sdk = AsyncMock(return_value=response)

    @asynccontextmanager
    async def aio():
        yield SimpleNamespace(models=SimpleNamespace(generate_content=sdk))

    def client(*, api_key, http_options):
        assert api_key == "unit-test-placeholder"
        assert http_options.timeout == 10_000
        assert http_options.retry_options.attempts == 1
        return SimpleNamespace(aio=aio())

    monkeypatch.setattr("src.gemini_decision.genai.Client", client)
    router = Router(GeminiDecision("unit-test-placeholder", model))
    run = asyncio.run(router.resolve("Hangisi daha uygun?"))

    assert run.decision.layer == "llm"
    assert run.usage == TokenUsage(800, 30, 3, 833)
    assert 0 < estimate_usage_cost(DEFAULT_MODEL, run.usage) < MAX_COST_USD
    sdk.assert_awaited_once()
    sent = sdk.await_args.kwargs
    assert sent["model"] == model
    body = json.loads(sent["contents"])
    assert set(body) == {"query", "catalog"}
    assert body["query"] == "Hangisi daha uygun?"
    assert all(set(clip) == {"clip_id", "title", "tags"} for clip in body["catalog"])
    config = sent["config"]
    assert config.response_mime_type == "application/json"
    assert set(config.response_json_schema["properties"]["clip_id"]["enum"]) == set(router.catalog)
    assert config.response_json_schema["additionalProperties"] is False
    assert config.thinking_config.thinking_level == thinking
    assert config.tools is None
    assert "unit-test-placeholder" not in sent["contents"]


def test_unpriced_model_is_never_dispatched(monkeypatch):
    def no_client(**kwargs):
        pytest.fail("Budget-rejected model must not create a client")

    monkeypatch.setattr("src.gemini_decision.genai.Client", no_client)
    router = Router(GeminiDecision("unit-test-placeholder", "unpriced-model"))
    run = asyncio.run(router.resolve("Hangisi daha uygun?"))

    assert run.decision.clip_id == FALLBACK_ID
    assert run.attempted is False


def test_real_gemini_integration():
    decide = GeminiDecision.from_env()
    if decide is None:
        pytest.skip("GEMINI_API_KEY missing")
    if os.environ.get("DRAWING_REPLI_LIVE_TEST") != "1":
        pytest.skip("Set DRAWING_REPLI_LIVE_TEST=1 to allow a real request")

    router = Router(decide)
    run = asyncio.run(router.resolve("Portrede iki gözün arası kaç birim bırakılmalı?"))

    assert run.decision.layer == "llm", run.decision.reason
    assert run.decision.clip_id == "yuz-oranlari"
    assert run.usage is not None and run.usage.input_tokens > 0
    assert estimate_usage_cost(decide.model, run.usage) <= MAX_COST_USD


@pytest.mark.parametrize("status", [200, 503])
def test_real_sdk_uses_mock_transport_without_retries(monkeypatch, status):
    import httpx
    from google import genai

    original_client = genai.Client
    requests = []

    def transport(request):
        requests.append(request)
        if status == 503:
            return httpx.Response(status, json={"error": {"code": 503, "message": "Unavailable"}})
        return httpx.Response(200, json={
            "candidates": [{
                "content": {"parts": [{"text": '{"clip_id":"goz-cizimi","confidence":0.88}'}],
                            "role": "model"},
                "finishReason": "STOP",
            }],
            "usageMetadata": {"promptTokenCount": 900, "candidatesTokenCount": 19,
                              "thoughtsTokenCount": 2, "totalTokenCount": 921},
        })

    def mock_client(**kwargs):
        kwargs["http_options"].async_client_args = {"transport": httpx.MockTransport(transport)}
        return original_client(**kwargs)

    monkeypatch.setattr("src.gemini_decision.genai.Client", mock_client)
    run = asyncio.run(
        Router(GeminiDecision("unit-test-placeholder", DEFAULT_MODEL)).resolve("Hangisi daha uygun?")
    )

    assert len(requests) == 1
    wire = requests[0]
    assert wire.headers["x-goog-api-key"] == "unit-test-placeholder"
    assert "unit-test-placeholder" not in str(wire.url)
    config = json.loads(wire.content)["generationConfig"]
    assert config["responseJsonSchema"]["properties"]["clip_id"]["enum"]
    assert config["thinkingConfig"]["thinking_level"] == "LOW"
    assert run.attempted
    if status == 200:
        assert run.decision.layer == "llm"
        assert run.usage == TokenUsage(900, 19, 2, 921)
    else:
        assert run.decision.clip_id == FALLBACK_ID
        assert run.usage is None
