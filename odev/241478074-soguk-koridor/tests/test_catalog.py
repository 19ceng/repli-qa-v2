"""TDD-1 · Damıtılmış katalog sözleşmesi (SPEC §3).

Oynatılan her şey bu katalogdaki bir kayıttır; bu testler kataloğun o sözleşmeye uyduğunu kilitler.
"""

import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
YT = re.compile(r"^https://www\.youtube\.com/watch\?v=([A-Za-z0-9_-]{11})$")


def content_clips():
    return [c for c in CATALOG["clips"] if c.get("kind") == "youtube"]


def fallback_cards():
    return [c for c in CATALOG["clips"] if c.get("kind") == "card"]


class TestCatalogShape(unittest.TestCase):
    def test_at_least_20_clips_and_a_fallback(self):
        self.assertGreaterEqual(len(content_clips()), 20)
        self.assertGreaterEqual(len(fallback_cards()), 1)

    def test_ids_are_unique(self):
        ids = [c["clip_id"] for c in CATALOG["clips"]]
        self.assertEqual(len(ids), len(set(ids)))

    def test_every_clip_is_a_10_to_60_second_range_of_a_real_source(self):
        for c in content_clips():
            with self.subTest(clip=c["clip_id"]):
                match = YT.match(c["source_url"])
                self.assertIsNotNone(match, "source_url orijinal YouTube linki olmalı")
                self.assertEqual(match.group(1), c["video_id"])
                self.assertIsInstance(c["start_s"], int)
                self.assertIsInstance(c["end_s"], int)
                self.assertGreaterEqual(c["start_s"], 0)
                self.assertTrue(10 <= c["end_s"] - c["start_s"] <= 60, "klip 10–60 sn olmalı")

    def test_every_clip_has_title_transcript_and_tags(self):
        for c in content_clips():
            with self.subTest(clip=c["clip_id"]):
                self.assertTrue(c["title"].strip())
                self.assertTrue(c["transcript"].strip())
                self.assertGreaterEqual(len(c["tags"]), 2)
                self.assertIsInstance(c["verified"], bool)

    def test_fallback_cards_are_prewritten_text_not_media(self):
        for c in fallback_cards():
            with self.subTest(card=c["clip_id"]):
                self.assertTrue(c["clip_id"].startswith("SYS_"))
                self.assertTrue(c["card_text"].strip())
                self.assertNotIn("source_url", c)


if __name__ == "__main__":
    unittest.main()
