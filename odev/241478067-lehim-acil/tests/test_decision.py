"""v2 karar katmanı TDD testleri: python -m unittest discover -s tests"""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from decision import CATALOG, FALLBACK, decide  # noqa: E402

UNSURE = "kartın üstündeki minik parça bir türlü yerinden oynamıyor"


def selector(clip_id):
    calls = []

    def pick(query, catalog):
        calls.append(query)
        return {"clip_id": clip_id, "tokens": 120, "cost_usd": 0.00002}

    pick.calls = calls
    return pick


class OffCatalogTests(unittest.TestCase):
    def test_off_catalog_clip_id_falls_back(self):
        for bad in ("HACK_99", "", None, 42, ["POMPA_01"], "pompa_01 "):
            with self.subTest(bad=bad):
                r = decide(UNSURE, selector=selector(bad))
                self.assertEqual(r["clip_id"], FALLBACK)
                self.assertEqual(r["layer"], "fallback")
                self.assertIn(r["clip_id"], CATALOG)

    def test_valid_llm_pick_is_used(self):
        r = decide(UNSURE, selector=selector("SOKME_01"))
        self.assertEqual((r["clip_id"], r["layer"]), ("SOKME_01", "llm"))


class EmptyInputTests(unittest.TestCase):
    def test_empty_input_falls_back_without_calling_llm(self):
        for query in ("", "   ", "\n\t", None, "?!", "a"):
            with self.subTest(query=query):
                pick = selector("POMPA_01")
                r = decide(query, selector=pick)
                self.assertEqual((r["clip_id"], r["layer"]), (FALLBACK, "fallback"))
                self.assertEqual(pick.calls, [], "LLM boş girdide çağrılmamalı")


if __name__ == "__main__":
    unittest.main()
