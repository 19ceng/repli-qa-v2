"""Karar motoru davranışları (SPEC §5, §7). TDD: her davranış önce kırmızı test olarak eklendi."""
import unittest

from tests.helpers import CATALOG, FALLBACK, FakeLLM


class EmptyInputTests(unittest.TestCase):
    @unittest.expectedFailure  # TDD kırmızı: src/decide.py henüz yok
    def test_empty_input_falls_back_without_calling_llm(self):
        from src.decide import decide
        llm = FakeLLM({"clip_id": "KARGO_SMS_LINK", "confidence": 0.9, "reason": "x"})
        for q in ["", "   ", "\n\t", None]:
            res = decide(q, CATALOG, llm=llm)
            self.assertEqual(res["clip_id"], FALLBACK)
            self.assertTrue(res["fallback"])
            self.assertEqual(res["layer"], "fallback")
        self.assertEqual(llm.calls, [])


if __name__ == "__main__":
    unittest.main()
