import json
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app import GOLDEN_SET, create_app
from src.router import FALLBACK_ID, ModelReply, Router


@pytest.mark.parametrize(("payload", "selected"), [
    ('{"clip_id":"goz-cizimi","confidence":0.91}', "goz-cizimi"),
    ('{"clip_id":"goz-cizimi","confidence":0.91,"video":"https://example.invalid"}', FALLBACK_ID),
])
def test_http_playback_metadata_comes_from_catalog(payload, selected):
    router = Router(AsyncMock(return_value=ModelReply(payload)))
    client = TestClient(create_app(router))
    response = client.post("/api/route", json={"query": "Hangisi daha uygun?"})

    assert response.status_code == 200
    decision = response.json()
    assert set(decision) == {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"}
    assert decision["clip_id"] == selected
    playback = client.get(f"/api/catalog/{decision['clip_id']}")
    assert playback.status_code == 200
    assert playback.json() == router.catalog[selected]
    assert "example.invalid" not in json.dumps(playback.json())
    assert client.get("/api/catalog/outside-catalog").status_code == 404
    assert len(client.get("/api/catalog").json()) == 21


def test_examples_returns_all_golden_questions_without_evaluation_metadata():
    client = TestClient(create_app(Router()))
    response = client.get("/api/examples")
    expected = json.loads(GOLDEN_SET.read_text(encoding="utf-8"))

    assert response.status_code == 200
    assert response.json() == [entry["question"] for entry in expected]


@pytest.mark.parametrize("body", [{}, {"query": 5}, {"query": "göz", "answer": "fake"}])
def test_http_rejects_invalid_request_schema(body):
    client = TestClient(create_app(Router()))
    assert client.post("/api/route", json=body).status_code == 422



def test_drawing_desk_defaults_to_no_provider_and_keeps_keys_server_side(monkeypatch):
    marker = "not-a-real-key-test-sentinel"
    monkeypatch.setenv("GEMINI_API_KEY", marker)
    monkeypatch.delenv("DRAWING_REPLI_ENABLE_GEMINI", raising=False)
    client = TestClient(create_app())

    assert client.get("/").status_code == 200
    assert "frame-src https://www.youtube.com" in client.get("/").headers["Content-Security-Policy"]
    assert client.get("/assets/graphite-study.webp").headers["content-type"] == "image/webp"
    urls = ("/", "/assets/app.js", "/assets/styles.css", "/api/catalog", "/api/examples", "/openapi.json")
    for path in urls:
        assert marker not in client.get(path).text
    assert client.get("/.env").status_code == client.get("/assets/.env").status_code == 404
    result = client.post("/api/route", json={"query": "Hangisi daha uygun?"}).json()
    assert marker not in json.dumps(result)
    assert result["layer"] == "fallback"
    assert result["reason"] == "Katalogda kesin bir eşleşme bulunamadı."
