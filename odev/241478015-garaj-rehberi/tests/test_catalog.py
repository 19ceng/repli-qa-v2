import json
import unittest
from urllib.parse import parse_qs, urlsplit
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


    def test_companion_videos_reference_known_topics_and_bounded_originals(self):
        videos = json.loads((Path(__file__).resolve().parents[1] / "public/videos.json").read_text(encoding="utf8"))
        self.assertEqual(set(videos), set(CATALOG) - {FALLBACK})
        self.assertGreaterEqual(len(videos), 20)
        for clip_id, video in videos.items():
            with self.subTest(clip_id=clip_id):
                self.assertIn(clip_id, CATALOG)
                self.assertNotEqual(clip_id, FALLBACK)
                self.assertTrue(10 <= video["end_s"] - video["start_s"] <= 60)
                parsed = urlsplit(video["source_url"])
                self.assertEqual((parsed.scheme, parsed.hostname, parsed.path), ("https", "www.youtube.com", "/watch"))
                self.assertRegex(parse_qs(parsed.query)["v"][0], r"^[A-Za-z0-9_-]{11}$")
