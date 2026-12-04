import sys
from pathlib import Path
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


def test_out_of_catalog_clip_id_falls_back():
    from src.router import route

    def fake_llm(_query: str, _candidates: list[dict]) -> dict:
        return {"clip_id": "NON_EXISTENT_CLIP_999", "confidence": 0.99, "reason": "uydurma id"}

    res = route("belirsiz bir ilk yardım sorusu", llm_fn=fake_llm)
    assert res["clip_id"] == "FALLBACK_112"
    assert res["fallback"] is True
    assert res["layer"] == "fallback"


def test_empty_input_skips_llm():
    from src.router import route

    called = {"count": 0}

    def fake_llm(_query: str, _candidates: list[dict]) -> dict:
        called["count"] += 1
        return {"clip_id": "HEIMLICH_YETISKIN_01", "confidence": 0.9, "reason": "test"}

    for empty in ("", "   ", "\n\t"):
        res = route(empty, llm_fn=fake_llm)
        assert res["clip_id"] == "FALLBACK_112"
        assert res["fallback"] is True
        assert res["layer"] == "fallback"
    assert called["count"] == 0


@pytest.mark.xfail(strict=True, reason="TDD red: validate_output henüz yazılmadı")
def test_no_generation_contract():
    from src.router import load_catalog, route, validate_output

    catalog = load_catalog()
    res = route("yetişkin heimlich manevrası nasıl yapılır?")
    assert set(res.keys()) == {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"}
    assert res["clip_id"] in catalog
    assert validate_output(res, catalog) == []
