"""Çerçeve katmanı (CRC-16 + exception çözme) birim testleri. Ödev 8'den taşındı; eşlemeler yeni kataloğa göre."""

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
import frame  # noqa: E402

CATALOG_IDS = {c["clip_id"] for c in json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))["clips"]}


class TestCRC(unittest.TestCase):
    def test_known_vectors(self):
        # Modbus spesifikasyonundaki klasik örnek: 01 03 00 00 00 01 → CRC 0x0A84 (hatta 84 0A)
        self.assertEqual(frame.crc16(bytes.fromhex("010300000001")), 0x0A84)
        self.assertEqual(frame.crc16(bytes.fromhex("018302")), 0xF1C0)

    def test_crc_over_full_frame_is_zero(self):
        self.assertEqual(frame.crc16(bytes.fromhex("010300000001840a")), 0)


class TestFrameExtraction(unittest.TestCase):
    def test_spaced_prefixed_and_blob_forms(self):
        for q in ["01 83 02 c0 f1", "0x01 0x83 0x02 0xc0 0xf1", "018302c0f1", "cevap: 01 83 02 c0 f1 geldi"]:
            with self.subTest(q=q):
                self.assertEqual(frame.extract_frame(q.replace(":", " ")), bytes.fromhex("018302c0f1"))

    def test_turkish_words_are_not_hex(self):
        # "de", "be", "ad", "fa" hex gibi görünür ama rakam yok → çerçeve değil.
        self.assertIsNone(frame.extract_frame("ben de be ad fa ca fe dedim"))

    def test_too_short(self):
        self.assertIsNone(frame.extract_frame("01 03 00"))


class TestFrameAnalysis(unittest.TestCase):
    def test_exception_codes_map_to_catalog_clips(self):
        cases = {
            "01 83 01 80 f0": "EXC_ILLEGAL_FUNC_01",
            "01 83 02 c0 f1": "EXC_ILLEGAL_ADDR_01",
            "01 83 03 01 31": "EXC_ILLEGAL_VALUE_01",
            "02 83 04 b0 f3": "EXC_SLAVE_FAIL_01",
            "01 83 06 c1 32": "EXC_SLAVE_FAIL_01",
        }
        for q, clip in cases.items():
            with self.subTest(q=q):
                self.assertEqual(frame.analyze(q)["clip_id"], clip)

    def test_every_mapped_clip_exists_in_catalog(self):
        self.assertTrue(set(frame.EXCEPTION_CLIPS.values()) | {"CRC_ERROR_01"} <= CATALOG_IDS)

    def test_bad_crc(self):
        out = frame.analyze("01 03 00 00 00 01 84 0b")
        self.assertEqual(out["clip_id"], "CRC_ERROR_01")
        self.assertIn("0x0A84", out["reason"])

    def test_valid_normal_frame_gives_note_not_clip(self):
        out = frame.analyze("01 03 00 00 00 01 84 0a")
        self.assertIsNone(out["clip_id"])
        self.assertIn("geçerli", out["reason"])


if __name__ == "__main__":
    unittest.main()
