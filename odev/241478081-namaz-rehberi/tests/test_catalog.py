"""Damıtılmış katalog sözleşmesi (odev 9): python3 -m unittest discover -s tests -v"""

import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "catalog.json"
REQUIRED = {"clip_id", "source_url", "start_s", "end_s", "title", "transcript", "tags"}
YT_URL = re.compile(r"^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$")


def load():
    return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))


class TestCatalogContract(unittest.TestCase):
    def test_catalog_file_exists(self):
        self.assertTrue(CATALOG_PATH.exists(), "catalog.json bulunamadı")

    def test_every_clip_has_required_fields(self):
        for c in load()["clips"]:
            with self.subTest(c.get("clip_id")):
                self.assertTrue(REQUIRED <= set(c), f"eksik alan: {REQUIRED - set(c)}")
                self.assertTrue(c["transcript"].strip())
                self.assertIsInstance(c["tags"], list)
                self.assertTrue(c["tags"], "tags boş olamaz")

    def test_source_url_is_original_youtube_link(self):
        for c in load()["clips"]:
            with self.subTest(c["clip_id"]):
                self.assertRegex(c["source_url"], YT_URL)

    def test_every_clip_is_10_to_60_seconds(self):
        for c in load()["clips"]:
            with self.subTest(c["clip_id"]):
                self.assertIsInstance(c["start_s"], int)
                self.assertIsInstance(c["end_s"], int)
                self.assertGreaterEqual(c["end_s"] - c["start_s"], 10)
                self.assertLessEqual(c["end_s"] - c["start_s"], 60)

    def test_at_least_20_clips_and_a_fallback(self):
        clips = load()["clips"]
        answers = [c for c in clips if not c.get("special") and not c.get("continues")]
        self.assertGreaterEqual(len(answers), 20)
        self.assertIn("FALLBACK_01", {c["clip_id"] for c in clips})

    def test_ids_unique(self):
        ids = [c["clip_id"] for c in load()["clips"]]
        self.assertEqual(len(ids), len(set(ids)))

    def test_continuation_parts_chain_to_existing_clips(self):
        """60 sn'yi aşan konular ardışık parçalara bölünür: parça -> 'next' ile bir sonrakine bağlanır."""
        by_id = {c["clip_id"]: c for c in load()["clips"]}
        for c in by_id.values():
            if "next" in c:
                with self.subTest(c["clip_id"]):
                    nxt = by_id[c["next"]]
                    self.assertEqual(nxt.get("continues"), c["clip_id"])
                    self.assertEqual(nxt["source_url"], c["source_url"])
                    self.assertEqual(nxt["start_s"], c["end_s"])


if __name__ == "__main__":
    unittest.main()
