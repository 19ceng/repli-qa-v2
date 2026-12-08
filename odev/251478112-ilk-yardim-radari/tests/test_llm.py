import io
import json
import socket
import urllib.error

import pytest

from src.catalog import load_catalog

pytestmark = pytest.mark.xfail(strict=True, reason="TDD-red: OpenRouter seçici (enum şeması, maliyet) henüz yok")
CAT = load_catalog()


class _Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def _ok(clip_id="YANIK", cost=0.00002, prompt=900, completion=20):
    content = json.dumps({"clip_id": clip_id, "confidence": 0.8, "reason": "kaynar su ve yanık"})
    return {"choices": [{"message": {"content": content}}],
            "usage": {"prompt_tokens": prompt, "completion_tokens": completion, "cost": cost}}


def _capture(monkeypatch, payload):
    from src import llm
    seen = []

    def opener(req, timeout):
        seen.append(json.loads(req.data))
        return _Resp(json.dumps(payload).encode())
    monkeypatch.setattr(llm.urllib.request, "urlopen", opener)
    return seen


def test_prompt_contains_only_question_and_id_title_tags():
    from src.llm import build_messages
    system, user = (m["content"] for m in build_messages("elime kaynar su döküldü", CAT))
    for c in CAT.values():
        assert c.clip_id in system and c.title in system
    some_transcript = CAT["YANIK"].transcript
    assert some_transcript[:40] not in system + user          # transcripts are never sent
    assert "youtube" not in (system + user).lower()             # nor URLs
    assert "elime kaynar su döküldü" in user


def test_output_is_constrained_by_enum_schema(monkeypatch):
    from src.llm import OpenRouterClient
    seen = _capture(monkeypatch, _ok())
    OpenRouterClient("k", "m", 2.0).choose("q", CAT)
    schema = seen[0]["response_format"]["json_schema"]["schema"]
    assert seen[0]["response_format"]["type"] == "json_schema"
    assert set(schema["properties"]["clip_id"]["enum"]) == set(CAT)
    assert schema["required"] == ["clip_id", "confidence", "reason"]
    assert seen[0]["usage"] == {"include": True}


def test_tokens_and_cost_reported(monkeypatch):
    from src.llm import OpenRouterClient
    _capture(monkeypatch, _ok(cost=0.000031, prompt=812, completion=24))
    got = OpenRouterClient("k", "m", 2.0).choose("q", CAT)
    assert got["clip_id"] == "YANIK"
    assert got["tokens"] == {"prompt": 812, "completion": 24}
    assert got["cost_usd"] == pytest.approx(0.000031)


@pytest.mark.parametrize("exc", [socket.timeout("t"), TimeoutError("t")])
def test_timeout_raises_llmerror(monkeypatch, exc):
    from src import llm
    def boom(req, timeout):
        raise exc
    monkeypatch.setattr(llm.urllib.request, "urlopen", boom)
    with pytest.raises(llm.LLMError, match="zaman"):
        llm.OpenRouterClient("k", "m", 0.1).choose("q", CAT)


def test_http_error_raises_llmerror(monkeypatch):
    from src import llm
    def boom(req, timeout):
        raise urllib.error.HTTPError(req.full_url, 429, "Too Many", {}, io.BytesIO(b"{}"))
    monkeypatch.setattr(llm.urllib.request, "urlopen", boom)
    with pytest.raises(llm.LLMError, match="429"):
        llm.OpenRouterClient("k", "m", 1).choose("q", CAT)


def test_reasoning_mandatory_model_retries_with_minimal_effort(monkeypatch):
    from src import llm
    bodies = []

    def opener(req, timeout):
        body = json.loads(req.data)
        bodies.append(body.get("reasoning"))
        if body.get("reasoning") == {"enabled": False}:
            msg = b'{"error":{"message":"Reasoning is mandatory for this endpoint and cannot be disabled."}}'
            raise urllib.error.HTTPError(req.full_url, 400, "Bad", {}, io.BytesIO(msg))
        return _Resp(json.dumps(_ok()).encode())
    monkeypatch.setattr(llm.urllib.request, "urlopen", opener)
    client = llm.OpenRouterClient("k", "m", 1)
    client.choose("q", CAT)
    client.choose("q", CAT)
    assert bodies == [{"enabled": False}, {"effort": "minimal"}, {"effort": "minimal"}]


def test_parse_tolerates_code_fence_and_rejects_garbage():
    from src.llm import LLMError, parse_choice
    assert parse_choice('```json\n{"clip_id": "BAYILMA", "confidence": 2, "reason": "r"}\n```')["confidence"] == 1.0
    with pytest.raises(LLMError):
        parse_choice("bilmiyorum")
