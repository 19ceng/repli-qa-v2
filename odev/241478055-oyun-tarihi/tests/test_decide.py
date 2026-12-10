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


def must_not_call(*_):
    raise AssertionError("LLM çağrılmamalıydı")


class EmptyInputTests(unittest.TestCase):
    def test_empty_input_falls_back_without_llm(self):
        for q in ("", "   ", "\n\t", None):
            with self.subTest(q=q):
                out = decide.decide(q, llm=must_not_call)
                self.assertEqual((out["clip_id"], out["layer"], out["tokens_in"]), ("FALLBACK_01", "fallback", 0))


CONTRACT = {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "tokens_in", "tokens_out"}


class NoGenerationTests(unittest.TestCase):
    """Üretim yasağı: cevap yalnızca katalogdaki bir kaydı işaret eder, içerik taşımaz."""

    def test_answer_has_only_contract_fields_even_if_llm_adds_content(self):
        chatty = lambda q, t: {"clip_id": "FALLBACK_01", "answer": "Mario'nun adı ev sahibinden gelir...",
                               "transcript": "uydurma metin", "video_url": "https://example.com/x.mp4"}
        for out in (decide.decide(VAGUE, llm=chatty), decide.decide("", llm=must_not_call),
                    decide.decide(VAGUE, llm=lambda q, t: {"clip_id": "UYDURMA_99"})):
            self.assertEqual(set(out), CONTRACT)
            self.assertNotIn("Mario'nun adı", out["reason"])

    def test_every_decidable_clip_is_a_complete_catalog_record(self):
        for clip_id, clip in decide.CLIPS.items():
            with self.subTest(clip_id):
                self.assertTrue(clip["source_url"].startswith("https://www.youtube.com/watch?v="))
                self.assertTrue(10 <= clip["end_s"] - clip["start_s"] <= 60)
                self.assertTrue(clip["title"].strip() and clip["transcript"].strip() and clip["tags"])


if __name__ == "__main__":
    unittest.main()
