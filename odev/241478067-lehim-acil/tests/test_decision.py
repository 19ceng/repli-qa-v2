"""v2 karar katmanı TDD testleri: python -m unittest discover -s tests"""

import json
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



RESPONSE_KEYS = {"clip_id", "youtube_id", "start_s", "end_s", "title", "source_url",
                 "layer", "reason", "latency_ms", "tokens", "cost_usd"}
CLIP_FIELDS = ("youtube_id", "start_s", "end_s", "title", "source_url")


class ProductionBanTests(unittest.TestCase):
    def check(self, r):
        self.assertEqual(set(r), RESPONSE_KEYS)
        clip = CATALOG[r["clip_id"]]
        for field in CLIP_FIELDS:
            self.assertEqual(r[field], clip[field], field)
        self.assertIn(r["layer"], {"keyword", "llm", "fallback"})

    def test_llm_cannot_inject_content(self):
        def chatty(query, catalog):
            return {"clip_id": "POMPA_01", "answer": "Havyayı 450 dereceye aç.", "title": "Uydurma başlık",
                    "start_s": 0, "end_s": 999, "reason": "Ben ürettim", "text": "serbest metin"}

        r = decide(UNSURE, selector=chatty)
        self.check(r)
        self.assertEqual(r["clip_id"], "POMPA_01")
        self.assertNotIn("Ben ürettim", r["reason"])
        for leaked in ("Havyayı 450", "Uydurma", "serbest metin"):
            self.assertNotIn(leaked, json.dumps(r, ensure_ascii=False))

    def test_every_path_obeys_contract(self):
        for query, pick in ((UNSURE, selector("SMD_01")), (UNSURE, selector("YOK_99")), ("", None),
                            ("pompa lehimi çekmiyor", None), ("x" * 500, None)):
            with self.subTest(query=query[:20]):
                self.check(decide(query, selector=pick))


if __name__ == "__main__":
    unittest.main()
