"""catalog.json veri kuralları (SPEC §3)."""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
CLIPS = DATA["clips"]


class CatalogTests(unittest.TestCase):
    def test_at_least_20_clips_plus_fallback(self):
        ids = [c["clip_id"] for c in CLIPS]
        self.assertIn(DATA["fallback_clip_id"], ids)
        self.assertGreaterEqual(len(ids) - 1, 20)

    def test_ids_unique_and_well_formed(self):
        ids = [c["clip_id"] for c in CLIPS]
        self.assertEqual(len(ids), len(set(ids)))
        for i in ids:
            self.assertRegex(i, r"^[A-Z0-9_]+$")

    def test_every_clip_is_10_to_60_seconds(self):
        for c in CLIPS:
            d = c["end_s"] - c["start_s"]
            self.assertTrue(10 <= d <= 60, f"{c['clip_id']}: {d} sn")
            self.assertGreaterEqual(c["start_s"], 0)

    def test_required_fields_and_source_link(self):
        for c in CLIPS:
            for f in ("clip_id", "source_url", "video_id", "start_s", "end_s", "title", "transcript", "tags"):
                self.assertIn(f, c, c.get("clip_id"))
            self.assertTrue(c["transcript"].strip(), c["clip_id"])
            self.assertTrue(c["tags"], c["clip_id"])
            self.assertEqual(c["source_url"], "https://www.youtube.com/watch?v=" + c["video_id"])
            self.assertRegex(c["video_id"], r"^[A-Za-z0-9_-]{11}$")


if __name__ == "__main__":
    unittest.main()
