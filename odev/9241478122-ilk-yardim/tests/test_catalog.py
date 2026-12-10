"""TDD-1 · Katalog sözleşmesi (SPEC §5): damıtılmış katalog, üretim değil seçim için tek kaynak."""

import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "catalog.json"
REQUIRED = {"clip_id", "source_url", "video_id", "start_s", "end_s", "title",
            "transcript", "tags", "channel", "category", "emergency_112"}


class CatalogContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(CATALOG.read_text(encoding="utf-8"))
        cls.clips = cls.data["clips"]

    def test_en_az_20_klip_ve_tek_fallback(self):
        normal = [c for c in self.clips if c["category"] != "fallback"]
        fallback = [c for c in self.clips if c["category"] == "fallback"]
        self.assertGreaterEqual(len(normal), 20)
        self.assertEqual(len(fallback), 1)
        self.assertEqual(fallback[0]["clip_id"], self.data["fallback_clip_id"])

    def test_zorunlu_alanlar(self):
        for c in self.clips:
            with self.subTest(clip=c.get("clip_id")):
                self.assertTrue(REQUIRED <= set(c), REQUIRED - set(c))
                self.assertTrue(c["transcript"].strip())
                self.assertTrue(c["tags"])

    def test_sure_10_ile_60_sn_arasi(self):
        for c in self.clips:
            with self.subTest(clip=c["clip_id"]):
                self.assertGreaterEqual(c["end_s"] - c["start_s"], 10)
                self.assertLessEqual(c["end_s"] - c["start_s"], 60)

    def test_orijinal_kaynak_linki(self):
        for c in self.clips:
            with self.subTest(clip=c["clip_id"]):
                self.assertRegex(c["video_id"], r"^[A-Za-z0-9_-]{11}$")
                self.assertEqual(c["source_url"], f"https://www.youtube.com/watch?v={c['video_id']}")

    def test_idler_benzersiz_ve_buyuk_harf(self):
        ids = [c["clip_id"] for c in self.clips]
        self.assertEqual(len(ids), len(set(ids)))
        for i in ids:
            self.assertRegex(i, r"^[A-Z0-9_]+$")


if __name__ == "__main__":
    unittest.main()
