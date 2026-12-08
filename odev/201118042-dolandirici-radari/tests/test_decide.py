"""Karar motoru davranışları (SPEC §5, §7). TDD: her davranış önce kırmızı test olarak eklendi."""
import unittest

from tests.helpers import CATALOG, FALLBACK, FakeLLM


class EmptyInputTests(unittest.TestCase):
    def test_empty_input_falls_back_without_calling_llm(self):
        from src.decide import decide
        llm = FakeLLM({"clip_id": "KARGO_SMS_LINK", "confidence": 0.9, "reason": "x"})
        for q in ["", "   ", "\n\t", None]:
            res = decide(q, CATALOG, llm=llm)
            self.assertEqual(res["clip_id"], FALLBACK)
            self.assertTrue(res["fallback"])
            self.assertEqual(res["layer"], "fallback")
        self.assertEqual(llm.calls, [])


if __name__ == "__main__":
    unittest.main()


VAGUE = "Bir mesaj geldi ama ne olduğunu anlamadım, bakar mısın"


class LlmChoiceTests(unittest.TestCase):
    @unittest.expectedFailure  # TDD kırmızı: LLM katmanı henüz yok
    def test_valid_llm_choice_is_used(self):
        from src.decide import decide
        llm = FakeLLM({"clip_id": "BANKA_2YE_BAS", "confidence": 0.8, "reason": "banka araması"})
        res = decide(VAGUE, CATALOG, llm=llm)
        self.assertEqual((res["clip_id"], res["layer"], res["fallback"]), ("BANKA_2YE_BAS", "llm", False))
        self.assertEqual(len(llm.calls), 1)

    @unittest.expectedFailure  # TDD kırmızı: katalog dışı id koruması henüz yok
    def test_clip_id_outside_catalog_falls_back(self):
        from src.decide import decide
        llm = FakeLLM({"clip_id": "UYDURMA_KLIP_99", "confidence": 0.99, "reason": "x"})
        res = decide(VAGUE, CATALOG, llm=llm)
        self.assertEqual(res["clip_id"], FALLBACK)
        self.assertTrue(res["fallback"])
        self.assertEqual(res["reason"], "katalog_disi_clip_id")
        self.assertEqual(len(llm.calls), 1)
