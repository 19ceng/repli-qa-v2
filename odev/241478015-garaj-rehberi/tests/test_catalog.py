import unittest
from pathlib import Path

from src.decision import CATALOG, FALLBACK


class CatalogTests(unittest.TestCase):
    def test_catalog_has_bounded_clips_and_real_sources(self):
        self.assertGreaterEqual(len(CATALOG), 21)
        self.assertIn(FALLBACK, CATALOG)
        public = Path(__file__).resolve().parents[1] / "public"
        sources = {}
        for clip_id, row in CATALOG.items():
            with self.subTest(clip_id=clip_id):
                self.assertEqual(set(row), {"clip_id", "source_url", "start_s", "end_s", "title", "transcript", "tags"})
                self.assertGreater(row["start_s"], 0)
                self.assertTrue(10 <= row["end_s"] - row["start_s"] <= 60)
                self.assertTrue(row["transcript"].strip())
                self.assertTrue((public / row["source_url"]).is_file())
                sources.setdefault(row["source_url"], []).append(row)
        self.assertGreaterEqual(len(sources), 3)
        for clips in sources.values():
            clips.sort(key=lambda row: row["start_s"])
            self.assertGreater(len(clips), 1)
            for previous, current in zip(clips, clips[1:]):
                self.assertLessEqual(previous["end_s"], current["start_s"])
