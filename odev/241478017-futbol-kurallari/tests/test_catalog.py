"""Gerçek `catalog.json` bütünlük ve kurallar denetimi (Kural 2, Kural 6, SPEC §3)."""
from __future__ import annotations

import json
import unittest
from collections import Counter
from pathlib import Path

from src.catalog import DEFAULT_CATALOG, MIN_CLIP_S, MAX_CLIP_S, load_catalog, validate_catalog_data

GOLDEN_PATH = Path(__file__).resolve().parent / "golden_eval.json"


class TestDistilledCatalog(unittest.TestCase):
    def test_catalog_schema_and_minimum_20_content_clips(self) -> None:
        raw = json.loads(DEFAULT_CATALOG.read_text(encoding="utf-8"))
        self.assertEqual(validate_catalog_data(raw), [])
        cat = load_catalog(DEFAULT_CATALOG)
        self.assertGreaterEqual(len(cat.content_ids), 20, "En az 20 içerik klibi olmalı.")
        self.assertIn(cat.fallback_clip_id, cat.clips)

        for clip in raw["clips"]:
            dur = clip["end_s"] - clip["start_s"]
            self.assertGreaterEqual(dur, MIN_CLIP_S, clip["clip_id"])
            self.assertLessEqual(dur, MAX_CLIP_S, clip["clip_id"])
            self.assertIn(clip["video_id"], clip["source_url"], clip["clip_id"])
            self.assertIn(f"t={clip['start_s']}s", clip["source_url"], clip["clip_id"])

    def test_golden_eval_distribution_and_catalog_alignment(self) -> None:
        cat = load_catalog(DEFAULT_CATALOG)
        data = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
        cases = data["cases"]
        self.assertGreaterEqual(len(cases), 25)
        counts = Counter(c["type"] for c in cases)
        self.assertGreaterEqual(counts["normal"], 12)
        self.assertGreaterEqual(counts["boundary"], 5)
        self.assertGreaterEqual(counts["attack"] + counts["offtopic"], 5)
        self.assertGreaterEqual(counts["repeat"], 3)
        for c in cases:
            self.assertIn(c["expected_clip_id"], cat.ids, c["id"])
            self.assertEqual(c["expected_clip_id"] == cat.fallback_clip_id, c["expected_fallback"], c["id"])


if __name__ == "__main__":
    unittest.main()
