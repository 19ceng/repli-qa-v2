import json
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app import create_app
from router import FALLBACK_ID, ModelReply, Router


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


@pytest.mark.parametrize("body", [{}, {"query": 5}, {"query": "göz", "answer": "fake"}])
def test_http_rejects_invalid_request_schema(body):
    client = TestClient(create_app(Router()))
    assert client.post("/api/route", json=body).status_code == 422
