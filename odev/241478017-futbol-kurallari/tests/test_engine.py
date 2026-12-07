"""TDD: karar motorunun davranış testleri (ağ gerektirmez; sahte LLM ve küçük test kataloğu)."""
from __future__ import annotations

import unittest
from pathlib import Path

from src.catalog import load_catalog
from src.config import Settings
from src.engine import decide
from src.llm import LLMResult

FIXTURE = Path(__file__).resolve().parent / "fixtures" / "mini_catalog.json"


class SpyLLM:
    """Çağrılıp çağrılmadığını kaydeden sahte LLM."""

    def __init__(self, result: LLMResult) -> None:
        self.result = result
        self.calls = 0

    def __call__(self, question, catalog, settings) -> LLMResult:
        self.calls += 1
        return self.result


class EngineTestBase(unittest.TestCase):
    def setUp(self) -> None:
        self.catalog = load_catalog(FIXTURE)
        # Anahtar varmış gibi davran ki LLM katmanı devrede olsun; ağ çağrısı sahte LLM'e gider.
        self.settings = Settings(api_key="test-placeholder")


class TestEmptyInputNeverReachesLLM(EngineTestBase):
    """Davranış 1: boş/boşluk/çok kısa girdi LLM'e gitmeden fallback'e düşer."""

    def test_empty_and_whitespace_inputs(self) -> None:
        for q in ("", "   ", "\n\t", "a", "?!", None):
            spy = SpyLLM(LLMResult("ok", '{"clip_id": "OFSAYT_TEST", "confidence": 0.9, "reason": "x"}'))
            res = decide(q, catalog=self.catalog, settings=self.settings, llm=spy)
            self.assertEqual(spy.calls, 0, f"LLM çağrılmamalıydı: {q!r}")
            self.assertEqual(res["clip_id"], "FB_TEST")
            self.assertTrue(res["fallback"])
            self.assertEqual(res["layer"], "keyword")


class TestUnknownClipFallsBack(EngineTestBase):
    """Davranış 2: katalog dışı clip_id, bozuk JSON, zaman aşımı veya düşük güvende fallback devreye girer."""

    def test_unknown_clip_id_from_llm_triggers_fallback(self) -> None:
        spy = SpyLLM(LLMResult("ok", '{"clip_id": "HAYALI_KLIP_999", "confidence": 0.96, "reason": "halüsinasyon"}'))
        res = decide("hakem penaltı atılırken neye bakar", catalog=self.catalog, settings=self.settings, llm=spy)
        self.assertEqual(res["clip_id"], "FB_TEST")
        self.assertTrue(res["fallback"])
        self.assertEqual(res["layer"], "fallback")
        self.assertEqual(res["llm_status"], "invalid_choice")

    def test_malformed_json_timeout_and_low_confidence_fall_back(self) -> None:
        cases = [
            (LLMResult("ok", "{bozuk json"), "bad_json"),
            (LLMResult("timeout"), "timeout"),
            (LLMResult("rate_limited"), "rate_limited"),
            (LLMResult("ok", '{"clip_id": "OFSAYT_TEST", "confidence": 0.25, "reason": "emin değilim"}'), "low_confidence"),
            (LLMResult("ok", '{"clip_id": "OFSAYT_TEST", "confidence": 1.7, "reason": "aralık dışı"}'), "invalid_choice"),
        ]
        for fake_resp, expected_status in cases:
            res = decide("belirsiz bir hakem kararı oldu", catalog=self.catalog, settings=self.settings, llm=SpyLLM(fake_resp))
            self.assertEqual(res["clip_id"], "FB_TEST", f"Beklenmeyen clip_id ({expected_status}): {res}")
            self.assertTrue(res["fallback"])
            self.assertEqual(res["layer"], "fallback")
            self.assertEqual(res["llm_status"], expected_status)


if __name__ == "__main__":
    unittest.main()
