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
