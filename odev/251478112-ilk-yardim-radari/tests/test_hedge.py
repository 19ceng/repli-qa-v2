import time

import pytest

from src.catalog import load_catalog
from src.llm import LLMError

pytestmark = pytest.mark.xfail(strict=True, reason="TDD-red: yedekli istek (Gemini -> OpenRouter) henüz yok")
CAT = load_catalog()


class Stub:
    def __init__(self, model, clip=None, delay=0.0, error=None):
        self.model, self.clip, self.delay, self.error, self.calls = model, clip, delay, error, 0

    def choose(self, query, catalog):
        self.calls += 1
        time.sleep(self.delay)
        if self.error:
            raise LLMError(self.error)
        return {"clip_id": self.clip, "confidence": 0.8, "reason": self.model, "cost_usd": 0.0,
                "tokens": {"prompt": 1, "completion": 1}, "model": self.model}


def test_fast_primary_secondary_never_called():
    from src.hedge import HedgedLLM
    p, s = Stub("gemini", "YANIK"), Stub("qwen", "BAYILMA")
    got = HedgedLLM(p, s, hedge_after_s=0.3).choose("q", CAT)
    assert got["clip_id"] == "YANIK" and got["model"] == "gemini" and s.calls == 0


def test_primary_error_goes_to_secondary_immediately():
    from src.hedge import HedgedLLM
    p, s = Stub("gemini", error="Gemini HTTP 503 hatası"), Stub("qwen", "BAYILMA")
    t0 = time.perf_counter()
    got = HedgedLLM(p, s, hedge_after_s=1.0).choose("q", CAT)
    assert got["model"] == "qwen" and time.perf_counter() - t0 < 0.5  # no need to wait for the hedge delay


def test_slow_primary_is_hedged():
    from src.hedge import HedgedLLM
    p, s = Stub("gemini", "YANIK", delay=1.0), Stub("qwen", "BAYILMA", delay=0.05)
    t0 = time.perf_counter()
    got = HedgedLLM(p, s, hedge_after_s=0.2).choose("q", CAT)
    assert got["model"] == "qwen" and time.perf_counter() - t0 < 0.6


def test_both_fail_raises():
    from src.hedge import HedgedLLM
    with pytest.raises(LLMError, match="503.*402|402.*503"):
        HedgedLLM(Stub("g", error="HTTP 503"), Stub("q", error="HTTP 402"), hedge_after_s=0.1).choose("q", CAT)
