"""LLM seçicisinin ağ olmadan doğrulanabilen kuralları (SPEC §4): istem yalnızca soru + clip_id/title/tags
içerir, çıktı JSON şemasında katalog kimlikleriyle (enum) kısıtlanır, bozuk cevap None olur."""

import json
import sys
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
import llm  # noqa: E402
import router  # noqa: E402


class TestPrompt(unittest.TestCase):
    def test_prompt_has_only_query_and_menu(self):
        msgs = llm.build_messages("slave cevap vermiyor", router.MENU)
        text = json.dumps(msgs, ensure_ascii=False)
        self.assertIn("slave cevap vermiyor", text)
        for c in router.CATALOG_DATA["clips"]:
            self.assertIn(c["clip_id"], text)
            # transkript, kaynak linki, video kimliği isteme girmez
            self.assertNotIn(c["source_url"], text)
            self.assertNotIn(c["transcript"][:40], text)

    def test_menu_fields(self):
        self.assertTrue(all(set(m) == {"clip_id", "title", "tags"} for m in router.MENU))

    def test_schema_enum_is_exactly_the_catalog(self):
        enum = llm.schema(router.MENU)["json_schema"]["schema"]["properties"]["clip_id"]["enum"]
        self.assertEqual(set(enum), set(router.CATALOG))


class TestParse(unittest.TestCase):
    def test_valid_and_fenced_json(self):
        self.assertEqual(llm.parse('{"clip_id": "BIAS_01"}'), "BIAS_01")
        self.assertEqual(llm.parse('```json\n{"clip_id": "BIAS_01"}\n```'), "BIAS_01")

    def test_garbage_is_none(self):
        for s in ("", "BIAS_01", "{}", '{"clip_id": 5}', "null", "<think>...</think>"):
            with self.subTest(s=s):
                self.assertIsNone(llm.parse(s))


class TestSelectorWithFakeHTTP(unittest.TestCase):
    def _fake(self, content, usage=None):
        body = json.dumps({"choices": [{"message": {"content": content}}],
                           "usage": usage or {"total_tokens": 900, "prompt_tokens": 880, "completion_tokens": 20,
                                              "cost": 0.00012}}).encode()
        resp = mock.MagicMock()
        resp.read.return_value = body
        resp.__enter__.return_value = resp
        return resp

    def test_selector_reports_tokens_and_cost(self):
        with mock.patch("urllib.request.urlopen", return_value=self._fake('{"clip_id": "HARDFAULT_01"}')):
            out = router.route("cihazim bazen tuhaf davraniyor", selector=llm.openrouter_selector("m", "k", 1))
        self.assertEqual((out["clip_id"], out["layer"], out["tokens"]), ("HARDFAULT_01", "llm", 900))
        self.assertAlmostEqual(out["cost_usd"], 0.00012)

    def test_out_of_enum_answer_falls_back(self):
        with mock.patch("urllib.request.urlopen", return_value=self._fake('{"clip_id": "JULIENNE_01"}')):
            out = router.route("cihazim bazen tuhaf davraniyor", selector=llm.openrouter_selector("m", "k", 1))
        self.assertEqual((out["clip_id"], out["layer"]), (router.FALLBACK_ID, "fallback"))

    def test_http_error_falls_back(self):
        with mock.patch("urllib.request.urlopen", side_effect=TimeoutError()):
            out = router.route("cihazim bazen tuhaf davraniyor", selector=llm.openrouter_selector("m", "k", 1))
        self.assertEqual(out["clip_id"], router.FALLBACK_ID)


if __name__ == "__main__":
    unittest.main()
