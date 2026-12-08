"""Gemini seçicisinin isteği ve cevabı (ağ yok, sahte HTTP)."""
import json
import unittest

from src.decide import llm_choices
from src.llm import build_request, cost_usd, make_gemini, parse_response
from tests.helpers import CATALOG, CLIP_IDS, FALLBACK


def fake_payload(clip_id="BANKA_2YE_BAS", tin=900, tout=20):
    return {"candidates": [{"content": {"parts": [{"text": json.dumps(
        {"clip_id": clip_id, "confidence": 0.8, "reason": "banka araması"})}]}}],
        "usageMetadata": {"promptTokenCount": tin, "candidatesTokenCount": tout}}


class RequestTests(unittest.TestCase):
    def setUp(self):
        self.body = build_request("bankadan aradılar", llm_choices(CATALOG), FALLBACK)

    def test_output_is_constrained_by_enum_of_catalog_ids(self):
        schema = self.body["generationConfig"]["responseSchema"]
        self.assertEqual(self.body["generationConfig"]["responseMimeType"], "application/json")
        self.assertEqual(set(schema["properties"]["clip_id"]["enum"]), CLIP_IDS)
        self.assertEqual(schema["required"], ["clip_id", "confidence", "reason"])

    def test_prompt_contains_only_query_and_id_title_tags(self):
        prompt = self.body["contents"][0]["parts"][0]["text"]
        self.assertIn("bankadan aradılar", prompt)
        for clip in CATALOG["clips"]:
            self.assertIn(clip["clip_id"], prompt)
            self.assertNotIn(clip["transcript"][:60], prompt)
            self.assertNotIn(clip["source_url"], prompt)

    def test_temperature_zero(self):
        self.assertEqual(self.body["generationConfig"]["temperature"], 0)


class ResponseTests(unittest.TestCase):
    def test_parse_adds_tokens_and_cost(self):
        ans = parse_response(fake_payload(tin=1000, tout=20), "gemini-3.1-flash-lite")
        self.assertEqual(ans["clip_id"], "BANKA_2YE_BAS")
        self.assertEqual(ans["tokens"], {"input": 1000, "output": 20})
        self.assertAlmostEqual(ans["cost_usd"], (1000 * 0.25 + 20 * 1.5) / 1e6)

    def test_cost_per_query_is_far_below_threshold(self):
        self.assertLess(cost_usd("gemini-3.1-flash-lite", 3000, 60), 0.01)

    def test_no_api_key_means_no_llm(self):
        self.assertIsNone(make_gemini(api_key=""))

    def test_call_goes_through_injected_transport(self):
        seen = {}

        def post(url, body, headers, timeout):
            seen.update(url=url, headers=headers, timeout=timeout)
            return fake_payload()

        llm = make_gemini(api_key="test-anahtar", model="gemini-3.1-flash-lite", timeout=2.5, post=post)
        ans = llm("bankadan aradılar", llm_choices(CATALOG))
        self.assertEqual(ans["clip_id"], "BANKA_2YE_BAS")
        self.assertIn("gemini-3.1-flash-lite:generateContent", seen["url"])
        self.assertEqual(seen["headers"]["x-goog-api-key"], "test-anahtar")
        self.assertNotIn("test-anahtar", seen["url"])


if __name__ == "__main__":
    unittest.main()
