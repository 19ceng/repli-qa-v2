"""TDD testleri — DrawSelect yönlendirici davranış doğrulaması."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


class TestDrawSelectRouter(unittest.TestCase):
    """DrawSelect yönlendirici çekirdek davranış testleri."""

    def test_out_of_catalog_clip_id_triggers_fallback(self) -> None:
        """TEST 1: Katalog dışı clip_id geldiğinde FALLBACK çalışmalı."""
        from src.router import route

        def fake_llm(_query: str, _catalog: dict) -> dict:
            return {
                "clip_id": "HAYALI_KLIP_999",
                "confidence": 0.94,
                "reason": "Katalogda olmayan bir klip önerildi.",
                "fallback": False,
                "layer": "llm",
            }

        result = route("çizim tarzımı nasıl geliştiririm", llm_client=fake_llm)
        self.assertEqual(result["clip_id"], "FALLBACK_01")
        self.assertTrue(result["fallback"])
        self.assertEqual(result["layer"], "fallback")


if __name__ == "__main__":
    unittest.main()
