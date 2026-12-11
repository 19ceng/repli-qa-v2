import asyncio
import json

import httpx
import pytest

from src.qwen_decision import QWEN_MODEL, QwenDecision
from src.router import FALLBACK_ID, Router, TokenUsage


@pytest.mark.parametrize("code", [200, 429])
def test_qwen_structured_selection_and_billing_metadata(monkeypatch, code):
    requests = []
    real_client = httpx.AsyncClient
    router = Router(QwenDecision("unit-test-placeholder"))
    def endpoint(request):
        requests.append(request)
        if code == 429:
            return httpx.Response(code, json={"error": {"message": "quota"}})
        return httpx.Response(200, json={
            "choices": [{"message": {"content": '{"clip_id":"goz-cizimi","confidence":0.94}'}}],
            "usage": {"prompt_tokens": 120, "completion_tokens": 23, "total_tokens": 143,
                      "completion_tokens_details": {"reasoning_tokens": 10}, "cost": 0.00002},
        })

    def mock_client(**kwargs):
        return real_client(transport=httpx.MockTransport(endpoint), **kwargs)

    monkeypatch.setattr("src.qwen_decision.httpx.AsyncClient", mock_client)
    run = asyncio.run(router.resolve("Hangisi daha uygun?"))
    assert len(requests) == 1
    sent = json.loads(requests[0].content)
    assert sent["model"] == QWEN_MODEL
    assert sent["provider"]["require_parameters"] and not sent["provider"]["allow_fallbacks"]
    config = sent["response_format"]["json_schema"]
    assert config["strict"] is True
    assert set(config["schema"]["properties"]["clip_id"]["enum"]) == set(router.catalog)
    assert all(set(clip) == {"clip_id", "title", "tags"}
               for clip in json.loads(sent["messages"][1]["content"])["catalog"])
    if code == 200:
        assert run.decision.layer == "llm"
        assert run.usage == TokenUsage(120, 23, 10, 143)
        assert run.billed_cost_usd == 0.00002
    else:
        assert run.decision.clip_id == FALLBACK_ID
        assert run.provider_error == "HTTP 429"
