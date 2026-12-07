"""Üretim yasağı (odev9): cevap yalnızca katalogdaki bir kayda işaret eder.

Cevap nesnesinde katalog dışı içerik taşıyabilecek alan (metin, link, video) olmamalı;
LLM ne döndürürse döndürsün oynatılan şey catalog.json'daki bir kayıttır.
"""

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from llm import MockLLM, build_messages  # noqa: E402
from router import CATALOG, route  # noqa: E402

GOLDEN = json.loads((ROOT / "tests" / "golden_eval.json").read_text(encoding="utf-8"))
ALLOWED_KEYS = {"clip_id", "category", "confidence", "reason", "fallback", "critical",
                "layer", "rule", "model", "latency_ms", "tokens", "cost_usd"}
LAYERS = {"keyword", "llm", "fallback"}

# Katalog dışı içerik sokmaya çalışan "kötü" LLM: geçerli bir clip_id'nin yanına uydurma alanlar ekler.
SMUGGLER = MockLLM(default={
    "clip_id": "PETEK_01", "confidence": 0.9, "reason": "r",
    "answer": "Petek için uydurma uzun bir cevap...", "video_url": "https://example.com/uydurma.mp4",
    "transcript": "uydurma transkript",
})


class TestNoGeneration(unittest.TestCase):
    def test_response_has_only_contract_fields(self):
        for llm in (None, MockLLM(), SMUGGLER):
            for case in GOLDEN:
                with self.subTest(case=case["id"], llm=getattr(llm, "name", None)):
                    r = route(case["query"], llm=llm)
                    self.assertLessEqual(set(r), ALLOWED_KEYS, f"fazla alan: {set(r) - ALLOWED_KEYS}")

    def test_every_answer_is_a_catalog_record(self):
        for case in GOLDEN:
            r = route(case["query"], llm=SMUGGLER)
            self.assertIn(r["clip_id"], CATALOG["by_id"], case["id"])

    def test_layer_is_keyword_llm_or_fallback(self):
        for case in GOLDEN:
            r = route(case["query"], llm=SMUGGLER)
            self.assertIn(r["layer"], LAYERS, case["id"])


class TestPromptContainsOnlyCatalogIndex(unittest.TestCase):
    """LLM'e yalnızca soru + clip_id/title/tags gider; transkript ve kaynak linki gitmez."""

    def setUp(self):
        self.text = json.dumps(build_messages("kombi basıncı düştü", CATALOG["clips"]), ensure_ascii=False)

    def test_prompt_has_question_ids_titles_and_tags(self):
        self.assertIn("kombi basıncı düştü", self.text)
        for c in CATALOG["clips"]:
            self.assertIn(c["id"], self.text)
            self.assertIn(c["title"], self.text)
            for tag in c["tags"]:
                self.assertIn(tag, self.text)

    def test_prompt_has_no_transcripts_or_urls(self):
        for c in CATALOG["clips"]:
            self.assertNotIn(c["transcript"][:40], self.text)
            if "source_url" in c:
                self.assertNotIn(c["source_url"], self.text)


if __name__ == "__main__":
    unittest.main()
