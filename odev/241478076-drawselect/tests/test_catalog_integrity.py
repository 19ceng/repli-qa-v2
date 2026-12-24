"""Katalog bütünlüğü ve YouTube embed URL testleri (Aşama 5)."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlparse

TESTS_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = TESTS_DIR.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


class TestCatalogIntegrity(unittest.TestCase):
    """DrawSelect katalog bütünlüğü için 10 zorunlu doğrulama testi."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.catalog_path = PROJECT_ROOT / "catalog.json"
        cls.raw_data = json.loads(cls.catalog_path.read_text(encoding="utf-8"))
        cls.clips = cls.raw_data.get("clips", [])
        cls.golden = json.loads((TESTS_DIR / "golden_eval.json").read_text(encoding="utf-8"))

    def test_01_at_least_20_normal_clips(self) -> None:
        """1. En az 20 normal klip bulunmalı."""
        normal_clips = [c for c in self.clips if c.get("clip_id") != "FALLBACK_01"]
        self.assertGreaterEqual(len(normal_clips), 20)

    def test_02_one_fallback_clip_exists(self) -> None:
        """2. Bir fallback klibi bulunmalı."""
        fallbacks = [c for c in self.clips if c.get("clip_id") == "FALLBACK_01"]
        self.assertEqual(len(fallbacks), 1)

    def test_03_clip_ids_are_unique(self) -> None:
        """3. clip_id değerleri benzersiz olmalı."""
        ids = [c.get("clip_id") for c in self.clips]
        self.assertEqual(len(ids), len(set(ids)))

    def test_04_every_source_url_is_populated(self) -> None:
        """4. Her kaynak URL dolu olmalı."""
        for clip in self.clips:
            url = clip.get("source_url", "")
            self.assertIsInstance(url, str)
            self.assertTrue(url.startswith("https://www.youtube.com/watch?v="), f"Geçersiz source_url: {clip.get('clip_id')}")

    def test_05_every_duration_between_10_and_60_seconds(self) -> None:
        """5. Her aralık 10–60 saniye olmalı."""
        for clip in self.clips:
            start_s = clip["start_s"]
            end_s = clip["end_s"]
            duration = end_s - start_s
            self.assertGreaterEqual(duration, 10, f"{clip.get('clip_id')} süresi < 10s")
            self.assertLessEqual(duration, 60, f"{clip.get('clip_id')} süresi > 60s")

    def test_06_start_less_than_end(self) -> None:
        """6. start_s < end_s olmalı."""
        for clip in self.clips:
            self.assertLess(clip["start_s"], clip["end_s"], f"{clip.get('clip_id')} için start_s < end_s sağlanmıyor")

    def test_07_every_clip_has_transcript(self) -> None:
        """7. Her klibin transcript alanı bulunmalı."""
        for clip in self.clips:
            transcript = clip.get("transcript", "")
            self.assertIsInstance(transcript, str)
            self.assertGreaterEqual(len(transcript.strip()), 20, f"{clip.get('clip_id')} transcript boş/yetersiz")

    def test_08_every_clip_has_tags(self) -> None:
        """8. Her klibin tags alanı bulunmalı."""
        for clip in self.clips:
            tags = clip.get("tags")
            self.assertIsInstance(tags, list, f"{clip.get('clip_id')} tags liste olmalı")
            if clip.get("clip_id") != "FALLBACK_01":
                self.assertGreaterEqual(len(tags), 2, f"{clip.get('clip_id')} tags en az 2 etiket içermeli")

    def test_09_golden_eval_expected_clips_exist_in_catalog(self) -> None:
        """9. Golden Eval expected_clip_id değerleri katalogda bulunmalı."""
        catalog_ids = {c.get("clip_id") for c in self.clips}
        for case in self.golden:
            expected = case.get("expected_clip_id") or case.get("expected_clip")
            self.assertIn(expected, catalog_ids, f"Golden eval {case.get('id')} klibi katalogda yok: {expected}")

    def test_10_youtube_embed_url_builds_correctly(self) -> None:
        """10. YouTube embed URL'si doğru oluşturulabilmeli."""
        from src.catalog import build_embed_url

        for clip in self.clips:
            embed = build_embed_url(clip)
            parsed = urlparse(embed)
            self.assertEqual(parsed.scheme, "https")
            self.assertIn(parsed.netloc, {"www.youtube-nocookie.com", "www.youtube.com"})
            self.assertTrue(parsed.path.startswith("/embed/"))
            qs = parse_qs(parsed.query)
            self.assertEqual(qs.get("start"), [str(clip["start_s"])])
            self.assertEqual(qs.get("end"), [str(clip["end_s"])])


if __name__ == "__main__":
    unittest.main()
