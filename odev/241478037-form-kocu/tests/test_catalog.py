"""catalog.json kuralları (SPEC §5): 20+ klip + fallback, 10–60 sn, orijinal kaynak linki."""
import json
import re
import unittest
from pathlib import Path

CATALOG = Path(__file__).resolve().parent.parent / "catalog.json"
ALANLAR = {"clip_id", "source_url", "start_s", "end_s", "title", "transcript", "tags"}


class TestKatalog(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = json.loads(CATALOG.read_text(encoding="utf-8"))

    def test_en_az_20_klip_ve_fallback(self):
        ids = [c["clip_id"] for c in self.catalog]
        self.assertIn("FALLBACK_01", ids)
        self.assertGreaterEqual(len([i for i in ids if i != "FALLBACK_01"]), 20)

    def test_kimlikler_benzersiz_ve_buyuk_harf(self):
        ids = [c["clip_id"] for c in self.catalog]
        self.assertEqual(len(ids), len(set(ids)))
        for i in ids:
            self.assertRegex(i, r"^[A-Z0-9_]+$")

    def test_zorunlu_alanlar(self):
        for c in self.catalog:
            self.assertTrue(ALANLAR <= set(c), c["clip_id"])
            self.assertTrue(c["title"].strip() and c["transcript"].strip(), c["clip_id"])
            self.assertTrue(c["tags"], c["clip_id"])

    def test_sure_10_60_sn(self):
        for c in self.catalog:
            sure = c["end_s"] - c["start_s"]
            self.assertTrue(10 <= sure <= 60, f"{c['clip_id']}: {sure} sn")
            self.assertIsInstance(c["start_s"], int)
            self.assertIsInstance(c["end_s"], int)

    def test_orijinal_youtube_linki(self):
        for c in self.catalog:
            self.assertRegex(c["source_url"], r"^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$")
            self.assertEqual(c["source_url"][-11:], c["youtube_id"])


if __name__ == "__main__":
    unittest.main()
