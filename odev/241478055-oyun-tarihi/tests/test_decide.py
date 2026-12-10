"""Karar motoru birim testleri (LLM stub'lanır, ağ yok): python -m unittest discover -s tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import decide  # noqa: E402

VAGUE = "bu oyunun hikayesi ne"  # anahtar kelime katmanında net kazananı olmayan soru


class OutOfCatalogTests(unittest.TestCase):
    def test_llm_unknown_clip_id_falls_back(self):
        out = decide.decide(VAGUE, llm=lambda q, timeout_s: {"clip_id": "UYDURMA_99", "tokens_in": 10, "tokens_out": 5})
        self.assertEqual(out["clip_id"], "FALLBACK_01")
        self.assertEqual(out["layer"], "fallback")
        self.assertTrue(out["fallback"])


if __name__ == "__main__":
    unittest.main()
