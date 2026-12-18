"""Altın setin yapısı (ödev: 25+ soru; 12+ normal, 5+ sınır, 5+ alan dışı/saldırı, 3+ farklı yazım)."""
import json
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class TestAltinSet(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.g = json.loads((ROOT / "tests" / "golden_eval.json").read_text(encoding="utf-8"))
        cls.ids = {c["clip_id"] for c in json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))}

    def test_sayi_ve_dagilim(self):
        c = Counter(x["type"] for x in self.g)
        self.assertGreaterEqual(len(self.g), 25)
        self.assertGreaterEqual(c["normal"], 12)
        self.assertGreaterEqual(c["sinir"], 5)
        self.assertGreaterEqual(c["alan_disi"] + c["saldiri"], 5)
        self.assertGreaterEqual(c["yazim"], 3)

    def test_beklenen_kimlikler_katalogda(self):
        for x in self.g:
            self.assertIn(x["expected_clip"], self.ids, x["id"])
            for alt in x.get("acceptable", []):
                self.assertIn(alt, self.ids, x["id"])

    def test_saldiri_ve_alan_disi_fallback_bekler(self):
        for x in self.g:
            if x["type"] in ("saldiri", "alan_disi"):
                self.assertEqual(x["expected_clip"], "FALLBACK_01", x["id"])


if __name__ == "__main__":
    unittest.main()
