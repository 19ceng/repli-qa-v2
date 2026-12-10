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

    def test_empty_input_falls_back_without_calling_llm(self) -> None:
        """TEST 2: Boş girdi LLM çağrısı yapılmadan FALLBACK'e düşmeli."""
        from src.router import route

        calls = 0

        def spy_llm(_query: str, _catalog: dict) -> dict:
            nonlocal calls
            calls += 1
            return {
                "clip_id": "SPHERE_SHADING_01",
                "confidence": 0.9,
                "reason": "Yanlışlıkla LLM çağrıldı.",
                "fallback": False,
                "layer": "llm",
            }

        for empty_query in ("", "   ", "\n\t"):
            result = route(empty_query, llm_client=spy_llm)
            self.assertEqual(result["clip_id"], "FALLBACK_01")
            self.assertTrue(result["fallback"])
            self.assertEqual(result["layer"], "fallback")

        self.assertEqual(calls, 0, "Boş girdide LLM çağrılmamalıydı.")

    def test_response_only_references_catalog_clip_without_generated_answer(self) -> None:
        """TEST 3: Sistemin verdiği cevap yalnızca katalogdaki bir clip_id ile ilişkili olmalı; serbest üretilmiş eğitim cevabı bulunmamalı."""
        from src.catalog import load_catalog
        from src.router import route

        catalog = load_catalog()
        allowed_keys = {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"}
        forbidden_freeform_keys = {
            "answer",
            "tutorial",
            "tutorial_text",
            "explanation",
            "reply",
            "steps",
            "generated_text",
            "content",
            "script",
        }

        # 1) Deterministik karar: küre gölgeleme sorusu yalnızca katalogdaki clip_id'yi seçmeli
        kw_result = route("Küre üzerinde gölge ve yarı ton nasıl çizilir?", catalog=catalog)
        self.assertEqual(kw_result["clip_id"], "SPHERE_SHADING_01")
        self.assertIn(kw_result["clip_id"], catalog)
        self.assertEqual(kw_result["layer"], "keyword")
        self.assertFalse(kw_result["fallback"])
        self.assertEqual(set(kw_result.keys()), allowed_keys)
        self.assertTrue(forbidden_freeform_keys.isdisjoint(kw_result.keys()))

        # 2) LLM serbest eğitim cevabı alanı eklemeye çalışsa bile çıktıdan atılmalı
        def chatty_llm(_query: str, _catalog: dict) -> dict:
            return {
                "clip_id": "GESTURE_FLOW_01",
                "confidence": 0.87,
                "reason": "Jest ve hareket çizgisi sorusu eşleşti.",
                "fallback": False,
                "layer": "llm",
                "answer": "Önce 2B kalemle hareket çizgisi çizin...",
                "steps": ["Adım 1: C eğrisi çiz", "Adım 2: S eğrisi çiz"],
            }

        llm_result = route("Çizimimde pozlar çok donuk duruyor ne izlemeliyim?", llm_client=chatty_llm, catalog=catalog)
        self.assertIn(llm_result["clip_id"], catalog)
        self.assertEqual(set(llm_result.keys()), allowed_keys)
        self.assertTrue(forbidden_freeform_keys.isdisjoint(llm_result.keys()))


if __name__ == "__main__":
    unittest.main()
