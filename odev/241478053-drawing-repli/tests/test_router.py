import asyncio
import json
from unittest.mock import AsyncMock

from router import FALLBACK_ID, ModelReply, Router


def test_unknown_model_clip_id_selects_fallback():
    model = AsyncMock(return_value=ModelReply('{"clip_id":"outside-catalog","confidence":0.99}'))
    result = asyncio.run(Router(model).route("Hangisi daha uygun?"))

    model.assert_awaited_once()
    assert result["clip_id"] == FALLBACK_ID
    assert result["fallback"] is True
    assert result["layer"] == "fallback"
