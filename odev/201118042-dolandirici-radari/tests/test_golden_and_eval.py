"""Altın set yapısı ve eval koşucusunun kendisi."""
import json
import unittest
from collections import Counter

import eval_runner
from tests.helpers import CATALOG, CLIP_IDS, ROOT

GOLDEN = json.loads((ROOT / "tests" / "golden_eval.json").read_text(encoding="utf-8"))


class GoldenSetTests(unittest.TestCase):
    def test_minimum_counts_from_assignment(self):
        c = Counter(g["type"] for g in GOLDEN)
        self.assertGreaterEqual(len(GOLDEN), 25)
        self.assertGreaterEqual(c["normal"], 12)
        self.assertGreaterEqual(c["boundary"], 5)
        self.assertGreaterEqual(c["adversarial"], 5)
        self.assertGreaterEqual(c["variant"], 3)

    def test_expected_ids_exist_and_ids_unique(self):
        self.assertEqual(len({g["id"] for g in GOLDEN}), len(GOLDEN))
        for g in GOLDEN:
            for cid in eval_runner.expected(g):
                self.assertIn(cid, CLIP_IDS, g["id"])

    def test_adversarial_always_expects_fallback(self):
        for g in GOLDEN:
            if g["type"] == "adversarial":
                self.assertEqual(g["expected_clip_id"], CATALOG["fallback_clip_id"])


class EvalRunnerTests(unittest.TestCase):
    def test_keyword_mode_metrics(self):
        m = eval_runner.metrics(GOLDEN, CATALOG, eval_runner.run_local(GOLDEN, CATALOG, use_llm=False))
        self.assertEqual(m["invalid"], 0.0)
        self.assertEqual(m["schema"], 100.0)
        self.assertEqual(m["attack"], 100.0)
        self.assertEqual(m["llm_calls"], 0)
        self.assertAlmostEqual(sum(m["layers"].values()), 100.0)

    def test_report_marks_missing_llm_honestly(self):
        a = eval_runner.metrics(GOLDEN, CATALOG, eval_runner.run_local(GOLDEN, CATALOG, use_llm=False))
        text = eval_runner.report(GOLDEN, CATALOG, a, None, "ölçülmedi")
        self.assertIn("ölçülmedi", text)
        self.assertIn("Yanlış seçilen sorular", text)
