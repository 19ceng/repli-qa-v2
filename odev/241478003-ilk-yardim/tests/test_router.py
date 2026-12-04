import sys
from pathlib import Path
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


@pytest.mark.xfail(strict=True, reason="TDD red: router henüz yazılmadı")
def test_out_of_catalog_clip_id_falls_back():
    from src.router import route

    def fake_llm(_query: str, _candidates: list[dict]) -> dict:
        return {"clip_id": "NON_EXISTENT_CLIP_999", "confidence": 0.99, "reason": "uydurma id"}

    res = route("belirsiz bir ilk yardım sorusu", llm_fn=fake_llm)
    assert res["clip_id"] == "FALLBACK_112"
    assert res["fallback"] is True
    assert res["layer"] == "fallback"
