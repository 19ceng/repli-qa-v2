import io
import json
import socket
import urllib.error

import pytest

from src.catalog import load_catalog

CAT = load_catalog()


class _Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def _ok(clip_id="YANIK", prompt=900, out=25, thoughts=0):
    text = json.dumps({"clip_id": clip_id, "confidence": 0.8, "reason": "kaynar su ve yanık"})
    return {"candidates": [{"content": {"parts": [{"text": text}]}}],
            "usageMetadata": {"promptTokenCount": prompt, "candidatesTokenCount": out, "thoughtsTokenCount": thoughts}}


def _capture(monkeypatch, payload):
    from src import gemini
    seen = []

    def opener(req, timeout):
        seen.append((req, json.loads(req.data)))
        return _Resp(json.dumps(payload).encode())
    monkeypatch.setattr(gemini.urllib.request, "urlopen", opener)
    return seen


def test_request_uses_enum_schema_and_header_key(monkeypatch):
    from src.gemini import GeminiClient
    seen = _capture(monkeypatch, _ok())
    GeminiClient("AIza-test-key", "gemini-x-flash-lite", 2.0).choose("elime kaynar su döküldü", CAT)
    req, body = seen[0]
    assert "AIza-test-key" not in req.full_url                      # key travels in a header, not the URL
    assert req.get_header("X-goog-api-key") == "AIza-test-key"
    assert "gemini-x-flash-lite:generateContent" in req.full_url
    cfg = body["generationConfig"]
    assert cfg["responseMimeType"] == "application/json" and cfg["temperature"] == 0
    assert set(cfg["responseSchema"]["properties"]["clip_id"]["enum"]) == set(CAT)
    system = body["systemInstruction"]["parts"][0]["text"]
    assert all(c.clip_id in system for c in CAT.values())
    assert CAT["YANIK"].transcript[:40] not in json.dumps(body, ensure_ascii=False)   # transcripts never sent


def test_tokens_and_free_tier_cost(monkeypatch):
    from src.gemini import GeminiClient
    _capture(monkeypatch, _ok(prompt=1500, out=30, thoughts=10))
    got = GeminiClient("k", "m", 2.0).choose("q", CAT)
    assert got["clip_id"] == "YANIK"
    assert got["tokens"] == {"prompt": 1500, "completion": 40}   # thoughts are billed as output
    assert got["cost_usd"] == 0.0                                  # free tier: nothing is paid


def test_paid_price_gives_cost(monkeypatch):
    from src.gemini import GeminiClient
    _capture(monkeypatch, _ok(prompt=1_000_000, out=1_000_000))
    got = GeminiClient("k", "m", 2.0, price_in_per_m=0.1, price_out_per_m=0.4).choose("q", CAT)
    assert got["cost_usd"] == pytest.approx(0.5)


@pytest.mark.parametrize("code,word", [(429, "kota"), (403, "403"), (500, "500")])
def test_http_errors_become_llmerror(monkeypatch, code, word):
    from src import gemini
    def boom(req, timeout):
        raise urllib.error.HTTPError(req.full_url, code, "x", {}, io.BytesIO(b"{}"))
    monkeypatch.setattr(gemini.urllib.request, "urlopen", boom)
    with pytest.raises(gemini.LLMError, match=word):
        gemini.GeminiClient("k", "m", 1).choose("q", CAT)


def test_timeout_and_blocked_answer(monkeypatch):
    from src import gemini
    def slow(req, timeout):
        raise socket.timeout("t")
    monkeypatch.setattr(gemini.urllib.request, "urlopen", slow)
    with pytest.raises(gemini.LLMError, match="zaman"):
        gemini.GeminiClient("k", "m", 0.1).choose("q", CAT)
    _capture(monkeypatch, {"promptFeedback": {"blockReason": "SAFETY"}})
    with pytest.raises(gemini.LLMError):
        gemini.GeminiClient("k", "m", 1).choose("q", CAT)


FAILOVER_RED = pytest.mark.xfail(strict=True, reason="TDD-red: 503/429'da yedek modele geçiş henüz yok")


@FAILOVER_RED
def test_failover_to_next_model_on_overload(monkeypatch):
    from src import gemini
    calls = []

    def opener(req, timeout):
        model = req.full_url.split("/models/")[1].split(":")[0]
        calls.append(model)
        if model == "ilk-model":
            raise urllib.error.HTTPError(req.full_url, 503, "overloaded", {}, io.BytesIO(b"{}"))
        return _Resp(json.dumps(_ok("BAYILMA")).encode())
    monkeypatch.setattr(gemini.urllib.request, "urlopen", opener)
    client = gemini.GeminiClient("k", "ilk-model,yedek-model", 3.0)
    got = client.choose("q", CAT)
    assert calls == ["ilk-model", "yedek-model"] and got["clip_id"] == "BAYILMA"
    assert got["model"] == "yedek-model"


def test_no_failover_on_client_errors(monkeypatch):
    from src import gemini
    calls = []

    def opener(req, timeout):
        calls.append(1)
        raise urllib.error.HTTPError(req.full_url, 400, "bad", {}, io.BytesIO(b"{}"))
    monkeypatch.setattr(gemini.urllib.request, "urlopen", opener)
    with pytest.raises(gemini.LLMError, match="400"):
        gemini.GeminiClient("k", "a,b", 3.0).choose("q", CAT)
    assert len(calls) == 1
