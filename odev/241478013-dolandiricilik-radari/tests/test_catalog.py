"""Katalog ve altın set bütünlüğü: damıtılmış veri ödev kurallarına uyuyor mu?"""

import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
CLIPS = CATALOG["clips"]
IDS = {c["clip_id"] for c in CLIPS}
REQUIRED = ("clip_id", "source_url", "start_s", "end_s", "title", "transcript", "tags")


class CatalogTests(unittest.TestCase):
    def test_at_least_20_clips_and_a_fallback(self):
        self.assertGreaterEqual(len([c for c in CLIPS if c["clip_id"] not in CATALOG["fallback_ids"]]), 20)
        self.assertTrue(set(CATALOG["fallback_ids"]) <= IDS)

    def test_required_fields_and_10_to_60_seconds(self):
        for c in CLIPS:
            with self.subTest(clip=c["clip_id"]):
                for f in REQUIRED:
                    self.assertIn(f, c)
                self.assertTrue(10 <= c["end_s"] - c["start_s"] <= 60, f"süre {c['end_s'] - c['start_s']} sn")
                self.assertTrue(c["transcript"].strip() or c["source_type"] == "local")

    def test_youtube_clips_link_to_original_source(self):
        for c in CLIPS:
            if c["source_type"] != "youtube":
                continue
            with self.subTest(clip=c["clip_id"]):
                self.assertRegex(c["video_id"], r"^[A-Za-z0-9_-]{11}$")
                self.assertTrue(c["source_url"].startswith(f"https://www.youtube.com/watch?v={c['video_id']}"))
                self.assertTrue(c.get("source_channel"))

    def test_local_media_exists(self):
        for c in CLIPS + [CATALOG["loop_clip"]]:
            if c["source_type"] == "local":
                with self.subTest(clip=c["clip_id"]):
                    self.assertTrue((ROOT / c["source_url"]).exists())

    def test_clip_ids_are_unique_and_safe(self):
        ids = [c["clip_id"] for c in CLIPS]
        self.assertEqual(len(ids), len(set(ids)))
        for i in ids:
            self.assertRegex(i, r"^[A-Z0-9_]+$")


class GoldenSetTests(unittest.TestCase):
    def test_golden_set_shape(self):
        cases = json.loads((ROOT / "tests" / "golden_eval.json").read_text(encoding="utf-8"))
        counts = {}
        for case in cases:
            counts[case["type"]] = counts.get(case["type"], 0) + 1
            self.assertIn(case["expected_clip"], IDS, case["id"])
            for alt in case.get("also_ok", []):
                self.assertIn(alt, IDS, case["id"])
        self.assertGreaterEqual(len(cases), 25)
        self.assertGreaterEqual(counts.get("normal", 0), 12)
        self.assertGreaterEqual(counts.get("boundary", 0), 5)
        self.assertGreaterEqual(counts.get("adversarial", 0), 5)
        self.assertGreaterEqual(counts.get("variant", 0), 3)

    def test_adversarial_cases_expect_fallback(self):
        cases = json.loads((ROOT / "tests" / "golden_eval.json").read_text(encoding="utf-8"))
        for case in cases:
            if case["type"] == "adversarial":
                self.assertIn(case["expected_clip"], CATALOG["fallback_ids"], case["id"])


if __name__ == "__main__":
    unittest.main()
