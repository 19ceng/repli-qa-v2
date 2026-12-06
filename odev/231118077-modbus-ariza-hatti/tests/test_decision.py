"""Karar motorunun TDD ile yazılan davranışları (SPEC §7).

Kırmızı adım: test önce @unittest.expectedFailure ile commit'lenir (test gerçekten başarısızdır, takım yeşil
kalır, pre-commit kancası geçer). Yeşil adım: kod yazılır ve aynı commit'te dekoratör kaldırılır.
"""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

OFF_KEYWORD_QUERY = "cihazim bazen tuhaf davraniyor, ne olabilir"  # hiçbir anahtar kelimeye uymaz → LLM'e gider


def fake_selector(clip_id, tokens=120):
    calls = []

    def select(query, menu):
        calls.append(query)
        return {"clip_id": clip_id, "tokens": tokens, "cost_usd": 0.0}

    select.calls = calls
    return select


class TestOutOfCatalogFallsBack(unittest.TestCase):
    """Davranış 1: LLM katalog dışı bir clip_id döndürürse fallback devreye girer."""

    @unittest.expectedFailure
    def test_unknown_clip_id_from_llm_falls_back(self):
        from router import FALLBACK_ID, route
        sel = fake_selector("JULIENNE_HAVUC_01")
        out = route(OFF_KEYWORD_QUERY, selector=sel)
        self.assertEqual(len(sel.calls), 1, "LLM'e gidilmeliydi")
        self.assertEqual(out["clip_id"], FALLBACK_ID)
        self.assertTrue(out["fallback"])
        self.assertEqual(out["layer"], "fallback")

    @unittest.expectedFailure
    def test_llm_exception_and_garbage_fall_back(self):
        from router import FALLBACK_ID, route

        def boom(query, menu):
            raise TimeoutError("429 / zaman aşımı")

        for sel in (boom, fake_selector(None), fake_selector(""), fake_selector({"x": 1})):
            with self.subTest(sel=sel):
                self.assertEqual(route(OFF_KEYWORD_QUERY, selector=sel)["clip_id"], FALLBACK_ID)


if __name__ == "__main__":
    unittest.main()
