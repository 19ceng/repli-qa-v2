"""Offline checks for the drawing-repli YouTube clip catalog."""

import json
import re
import unittest
from pathlib import Path


CATALOG_PATH = Path(__file__).resolve().parents[1] / "catalog.json"
REQUIRED_FIELDS = {
    "clip_id", "source_url", "start_s", "end_s", "title", "transcript", "tags"
}
FALLBACK_ID = "cizim-fallback"
YOUTUBE_WATCH_URL = re.compile(r"https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}")


class CatalogTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.clips = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))

    def test_at_least_twenty_normal_clips_and_one_fallback(self):
        self.assertIsInstance(self.clips, list)
        self.assertGreaterEqual(len(self.clips), 21)
        self.assertGreaterEqual(
            sum(clip["clip_id"] != FALLBACK_ID for clip in self.clips), 20
        )

    def test_clip_ids_are_unique(self):
        ids = [clip["clip_id"] for clip in self.clips]
        self.assertEqual(len(ids), len(set(ids)))

    def test_required_fields_have_expected_types(self):
        for index, clip in enumerate(self.clips):
            with self.subTest(index=index):
                self.assertIsInstance(clip, dict)
                self.assertEqual(REQUIRED_FIELDS, set(clip))
                for field in ("clip_id", "title", "source_url"):
                    self.assertIsInstance(clip[field], str)
                    self.assertTrue(clip[field].strip(), field)
                transcript = clip["transcript"]
                if transcript is not None:
                    self.assertIsInstance(transcript, str)
                    self.assertTrue(transcript.strip())
                tags = clip["tags"]
                self.assertIsInstance(tags, list)
                self.assertTrue(tags)
                for tag in tags:
                    self.assertIsInstance(tag, str)
                    self.assertTrue(tag.strip())

    def test_clip_lengths_are_10_to_60_seconds(self):
        for clip in self.clips:
            with self.subTest(clip_id=clip["clip_id"]):
                start, end = clip["start_s"], clip["end_s"]
                self.assertIs(type(start), int)
                self.assertIs(type(end), int)
                self.assertGreaterEqual(start, 0)
                self.assertGreaterEqual(end - start, 10)
                self.assertLessEqual(end - start, 60)

    def test_urls_are_canonical_youtube_watch_urls(self):
        for clip in self.clips:
            with self.subTest(clip_id=clip["clip_id"]):
                self.assertIsNotNone(YOUTUBE_WATCH_URL.fullmatch(clip["source_url"]))

    def test_exact_video_segments_are_unique(self):
        segments = {
            (clip["source_url"], clip["start_s"], clip["end_s"]) for clip in self.clips
        }
        self.assertEqual(len(self.clips), len(segments))

    def test_fallback_is_present_once(self):
        self.assertEqual(sum(clip["clip_id"] == FALLBACK_ID for clip in self.clips), 1)


if __name__ == "__main__":
    unittest.main()
