"""Damıtılmış katalog sözleşmesi (odev9).

Her klip, gerçek bir kaynağın 10–60 sn'lik bir aralığıdır: source_url + start_s/end_s.
"""

import json
import re
import unittest
from pathlib import Path

CATALOG = json.loads((Path(__file__).resolve().parent.parent / "src" / "catalog.json").read_text(encoding="utf-8"))
YT = re.compile(r"^https://www\.youtube\.com/watch\?v=([A-Za-z0-9_-]{11})$")


class TestCatalogSchema(unittest.TestCase):
    def clips(self):
        return [c for c in CATALOG["clips"] if c["id"] != "FALLBACK_01"]

    def test_at_least_20_clips_plus_fallback(self):
        ids = [c["id"] for c in CATALOG["clips"]]
        self.assertIn("FALLBACK_01", ids)
        self.assertGreaterEqual(len(self.clips()), 20)
        self.assertEqual(len(ids), len(set(ids)), "tekrarlı clip_id")

    def test_every_clip_is_a_10_to_60_second_range_of_a_real_source(self):
        for c in self.clips():
            with self.subTest(c["id"]):
                m = YT.match(c.get("source_url", ""))
                self.assertIsNotNone(m, "source_url bir YouTube watch linki olmalı")
                self.assertEqual(c["video_id"], m.group(1))
                self.assertIsInstance(c["start_s"], int)
                self.assertIsInstance(c["end_s"], int)
                self.assertTrue(10 <= c["end_s"] - c["start_s"] <= 60, f"süre {c['end_s'] - c['start_s']} sn")

    def test_every_clip_has_title_transcript_tags_and_channel(self):
        for c in self.clips():
            with self.subTest(c["id"]):
                self.assertTrue(c["title"].strip())
                self.assertTrue(c["transcript"].strip(), "klip aralığında söylenen metin")
                self.assertTrue(c["channel"].strip(), "kaynak kanal adı")
                self.assertIsInstance(c["tags"], list)
                self.assertGreaterEqual(len(c["tags"]), 2)


# Türkiye'de geçerli acil / arıza hatları (resmi kaynaklarla doğrulandı, bkz. SPEC.md).
KNOWN_LINES = {"112": "Acil Çağrı", "185": "Su Arıza", "186": "Elektrik Arıza", "187": "Doğalgaz Acil"}


class TestEmergencyNumbers(unittest.TestCase):
    """Video yetmezse kullanıcı doğru hattı tek dokunuşla arayabilmeli (Habibe'nin önerisi)."""

    by_id = {c["id"]: c for c in CATALOG["clips"]}

    def numbers(self, cid):
        return {e["number"] for e in self.by_id[cid].get("emergency", [])}

    def test_every_critical_clip_has_an_emergency_line(self):
        for c in CATALOG["clips"]:
            if c["critical"]:
                with self.subTest(c["id"]):
                    self.assertTrue(c.get("emergency"), "kritik klipte acil numara yok")

    def test_numbers_are_known_lines_with_correct_labels(self):
        for c in CATALOG["clips"]:
            for e in c.get("emergency", []):
                with self.subTest(c["id"], number=e["number"]):
                    self.assertIn(e["number"], KNOWN_LINES)
                    self.assertEqual(e["label"], KNOWN_LINES[e["number"]])

    def test_topic_specific_lines(self):
        self.assertIn("187", self.numbers("ACIL_GAZ_01"))
        self.assertIn("112", self.numbers("ACIL_ELEKTRIK_01"))
        self.assertIn("112", self.numbers("ACIL_CO_01"))
        self.assertIn("186", self.numbers("SIGORTA_01"))
        self.assertIn("185", self.numbers("SU_KACAK_01"))


if __name__ == "__main__":
    unittest.main()
