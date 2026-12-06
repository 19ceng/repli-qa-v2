"""Üretim yasağı: oynatılan her şey catalog.json'daki bir kayıttır; soru anında içerik üretilmez."""

import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from router import Router, load_catalog  # noqa: E402

CATALOG = load_catalog()
CATALOG_IDS = {c["clip_id"] for c in CATALOG["clips"]}
# Cevap nesnesinde izin verilen alanlar: seçim (clip_id), seçimin gerekçesi ve ölçüm.
# 'text', 'answer', 'transcript', 'audio' gibi içerik taşıyan bir alan OLAMAZ.
CONTRACT_KEYS = {"clip_id", "category", "confidence", "reason", "fallback", "layer", "latency_ms"}
GOLDEN = json.loads((ROOT / "tests" / "golden_eval.json").read_text(encoding="utf-8"))


class TestNoGeneration(unittest.TestCase):
    def test_response_has_no_content_field_and_points_into_catalog(self):
        router = Router(CATALOG)
        for case in GOLDEN:
            with self.subTest(case["id"]):
                r = router.route(case["query"])
                self.assertEqual(set(r), CONTRACT_KEYS)
                self.assertIn(r["clip_id"], CATALOG_IDS)

    def test_llm_free_text_never_reaches_the_user(self):
        """LLM gerekçeyle birlikte uzun bir 'cevap' da yazsa, kullanıcıya yalnızca katalog klibi gider."""
        def chatty_llm(q, clips):
            return {"clip_id": "SECDE_01", "confidence": 0.9, "reason": "secde",
                    "answer": "Secde şöyle yapılır: ... (modelin uydurduğu metin)"}
        r = Router(CATALOG, use_llm=True, llm=chatty_llm).route("namazda gülersem ne olur")
        self.assertEqual(set(r), CONTRACT_KEYS)
        self.assertNotIn("uydurduğu", json.dumps(r, ensure_ascii=False))

    def test_ui_does_not_synthesize_speech(self):
        """Arayüz metni seslendirmez (TTS = soru anında ses üretimi)."""
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIsNone(re.search(r"speechSynthesis|SpeechSynthesisUtterance", html))

    def test_ui_plays_catalog_interval(self):
        """Oynatıcı, katalogdaki start_s/end_s aralığını kullanır (kaynağın başından değil)."""
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn("startSeconds: clip.start_s", html)
        self.assertIn("endSeconds: clip.end_s", html)


if __name__ == "__main__":
    unittest.main()
