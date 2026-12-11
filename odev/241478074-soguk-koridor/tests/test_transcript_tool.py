"""TDD-5 · Damıtma aracı (tools/transcripts.py): gerçek altyazıdan klip aralığının metnini çıkarmak.

Araç soru anında değil, katalog hazırlanırken çevrimdışı çalışır (Ödev 9 · Kural 1: transkript çıkarmak serbest).
Testler ağa çıkmaz: YouTube yerine sahte bir altyazı verilir.
"""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

from transcripts import find_mentions, segment_text, update_catalog  # noqa: E402

SNIPPETS = [
    {"text": "Welcome to the data center.", "start": 0.0, "duration": 4.0},
    {"text": "Power comes in from the grid", "start": 70.0, "duration": 3.0},
    {"text": "and a backup UPS keeps servers running.", "start": 73.0, "duration": 4.0},
    {"text": "If the grid fails the generators start.", "start": 90.0, "duration": 6.0},
    {"text": "Cooling is next.", "start": 96.5, "duration": 2.0},
]


class TestSegmentText(unittest.TestCase):
    def test_takes_only_snippets_overlapping_the_range(self):
        self.assertEqual(segment_text(SNIPPETS, 71, 95),
                         "Power comes in from the grid and a backup UPS keeps servers running. "
                         "If the grid fails the generators start.")

    def test_empty_when_range_has_no_speech(self):
        self.assertEqual(segment_text(SNIPPETS, 200, 230), "")

    def test_collapses_newlines_and_spaces(self):
        snippets = [{"text": "line one\nline   two", "start": 10.0, "duration": 2.0}]
        self.assertEqual(segment_text(snippets, 10, 20), "line one line two")


class TestFindMentions(unittest.TestCase):
    def test_finds_seconds_where_a_word_is_said(self):
        self.assertEqual(find_mentions(SNIPPETS, "ups"), [73])
        self.assertEqual(find_mentions(SNIPPETS, "grid"), [70, 90])

    def test_case_insensitive_and_whole_word(self):
        self.assertEqual(find_mentions(SNIPPETS, "GENERATORS"), [90])
        self.assertEqual(find_mentions(SNIPPETS, "gen"), [])


class TestUpdateCatalog(unittest.TestCase):
    def catalog(self):
        return {"clips": [
            {"clip_id": "A", "kind": "youtube", "video_id": "vid11chars1", "start_s": 71, "end_s": 95,
             "transcript": "Türkçe özet", "transcript_kind": "ozet"},
            {"clip_id": "B", "kind": "youtube", "video_id": "vid11chars2", "start_s": 10, "end_s": 30,
             "transcript": "Diğer özet", "transcript_kind": "ozet"},
            {"clip_id": "SYS_X", "kind": "card", "card_text": "kart"},
        ]}

    def test_replaces_summary_with_real_subtitle_and_keeps_summary(self):
        cat = self.catalog()
        calls = []

        def fetch(video_id):
            calls.append(video_id)
            if video_id == "vid11chars2":
                raise RuntimeError("altyazı yok")
            return SNIPPETS, "en"

        report = update_catalog(cat, fetch)
        a, b = cat["clips"][0], cat["clips"][1]
        self.assertEqual(a["transcript_kind"], "altyazi")
        self.assertEqual(a["transcript_lang"], "en")
        self.assertTrue(a["transcript"].startswith("Power comes in"))
        self.assertEqual(a["summary_tr"], "Türkçe özet")
        # Altyazısı alınamayan klip değişmez, rapor hatayı söyler.
        self.assertEqual((b["transcript"], b["transcript_kind"]), ("Diğer özet", "ozet"))
        self.assertIn("B", report["failed"])
        self.assertEqual(report["updated"], ["A"])
        self.assertNotIn("transcript", cat["clips"][2])
        self.assertEqual(sorted(calls), ["vid11chars1", "vid11chars2"])

    def test_each_video_is_fetched_once(self):
        cat = self.catalog()
        cat["clips"][1]["video_id"] = "vid11chars1"
        calls = []
        update_catalog(cat, lambda vid: (calls.append(vid), (SNIPPETS, "en"))[1])
        self.assertEqual(calls, ["vid11chars1"])

    def test_silent_range_keeps_summary(self):
        cat = self.catalog()
        cat["clips"][0].update(start_s=200, end_s=230)
        report = update_catalog(cat, lambda vid: (SNIPPETS, "en"))
        self.assertEqual(cat["clips"][0]["transcript_kind"], "ozet")
        self.assertIn("A", report["failed"])


if __name__ == "__main__":
    unittest.main()
