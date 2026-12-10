import asyncio
import json
from unittest.mock import AsyncMock

import pytest

from router import FALLBACK_ID, ModelReply, Router


def test_unknown_model_clip_id_selects_fallback():
    model = AsyncMock(return_value=ModelReply('{"clip_id":"outside-catalog","confidence":0.99}'))
    result = asyncio.run(Router(model).route("Hangisi daha uygun?"))

    model.assert_awaited_once()
    assert result["clip_id"] == FALLBACK_ID
    assert result["fallback"] is True
    assert result["layer"] == "fallback"


@pytest.mark.parametrize("query", ["", " \t\n "])
def test_blank_input_bypasses_model(query):
    model = AsyncMock(return_value=ModelReply('{"clip_id":"goz-cizimi","confidence":0.99}'))
    result = asyncio.run(Router(model).route(query))

    model.assert_not_awaited()
    assert result["clip_id"] == FALLBACK_ID
    assert result["layer"] == "fallback"


def test_generated_content_is_rejected_and_playback_resolves_to_catalog():
    external_url = "https://example.invalid/generated-video"
    payload = {
        "clip_id": "goz-cizimi",
        "confidence": 0.99,
        "answer": "Sunucuya ait olmayan metin",
        "source_url": external_url,
    }
    model = AsyncMock(return_value=ModelReply(json.dumps(payload)))
    router = Router(model)
    result = asyncio.run(router.route("Hangisi daha uygun?"))

    assert set(result) == {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"}
    assert result["clip_id"] == FALLBACK_ID
    assert router.catalog[result["clip_id"]]["source_url"] == router.catalog[FALLBACK_ID]["source_url"]
    assert external_url not in json.dumps(result)
