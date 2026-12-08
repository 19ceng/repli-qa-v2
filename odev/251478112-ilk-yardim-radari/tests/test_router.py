import pytest

from src.catalog import FALLBACK_ID
from src.router import Router
from tests.helpers import FakeLLM, small_catalog

CAT = small_catalog()
VAGUE = "dedem birden fenalaştı ne yapmalıyım"  # no tag matches -> goes to the LLM selector


def test_llm_unknown_clip_id_falls_back():
    llm = FakeLLM({"clip_id": "UYDURMA_KLIP_99", "confidence": 0.99, "reason": "uydurdum"})
    got = Router(CAT, llm).route(VAGUE)
    assert llm.calls == 1
    assert got["clip_id"] == FALLBACK_ID
    assert got["fallback"] is True and got["layer"] == "fallback"
    assert "katalog" in got["reason"].lower()


@pytest.mark.xfail(strict=True, reason="TDD-red: deterministik ön katman (boş girdi) henüz yok")
@pytest.mark.parametrize("q", ["", "   ", "\n\t", None, 123, "??!!", "a"])
def test_empty_input_falls_back_without_llm(q):
    llm = FakeLLM({"clip_id": "YANIK", "confidence": 0.9, "reason": "x"})
    got = Router(CAT, llm).route(q)
    assert llm.calls == 0
    assert got["clip_id"] == FALLBACK_ID and got["layer"] == "guard"
