"""Hafif LLM seçici sözleşmesi: istem yalnızca soru + clip_id/title/tags; çıktı enum ile kısıtlı; token/maliyet ölçülür."""

import json
import os
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

import llm  # noqa: E402
from router import Router, load_catalog  # noqa: E402

CATALOG = load_catalog()
CANDIDATES = [c for c in CATALOG["clips"] if not c.get("continues")]
CANDIDATE_IDS = [c["clip_id"] for c in CANDIDATES]


def fake_post(reply: dict, usage: dict):
    """OpenRouter'ın HTTP cevabını taklit eden taşıyıcı; gönderilen gövdeyi kaydeder."""
    sent = {}

    def _post(url, body, headers, timeout):
        sent["body"] = body
        return {"choices": [{"message": {"content": json.dumps(reply, ensure_ascii=False)}}], "usage": usage}
    return _post, sent


class TestRequestShape(unittest.TestCase):
    def setUp(self):
        self.req = llm.build_request("Secdede ne diyorum?", CATALOG["clips"], model="qwen/test")

    def test_output_is_constrained_by_json_schema_enum(self):
        rf = self.req["response_format"]
        self.assertEqual(rf["type"], "json_schema")
        schema = rf["json_schema"]["schema"]
        self.assertEqual(sorted(schema["properties"]["clip_id"]["enum"]), sorted(CANDIDATE_IDS))
        self.assertEqual(set(schema["required"]), {"clip_id", "confidence", "reason"})
        self.assertFalse(schema["additionalProperties"])

    def test_continuation_parts_are_not_candidates(self):
        enum = self.req["response_format"]["json_schema"]["schema"]["properties"]["clip_id"]["enum"]
        self.assertFalse([cid for cid in enum if "_P" in cid])

    def test_prompt_contains_only_question_and_id_title_tags(self):
        text = json.dumps(self.req["messages"], ensure_ascii=False)
        self.assertIn("Secdede ne diyorum?", text)
        for c in CANDIDATES:
            self.assertIn(c["clip_id"], text)
            self.assertIn(c["title"], text)
        for c in CATALOG["clips"]:  # transkriptler (içerik) LLM'e gönderilmez
            self.assertNotIn(c["transcript"][:40], text)
        self.assertNotIn("source_url", text)

    def test_usage_is_requested(self):
        self.assertEqual(self.req.get("usage"), {"include": True})

    def test_output_budget_leaves_room_for_reasoning_models(self):
        """Canlıda görülen hata: 'düşünen' bir model 80 token'ı düşünmeye harcayıp boş cevap döndürdü."""
        self.assertGreaterEqual(self.req["max_tokens"], 400)


class TestReasoningSwitch(unittest.TestCase):
    """Canlıda görülen hata: düşünen model 2,5 sn sınırını aştı. Düşünme .env/Vercel ayarıyla kapatılabilmeli."""

    def tearDown(self):
        os.environ.pop("OPENROUTER_REASONING_OFF", None)

    def test_reasoning_param_absent_by_default(self):
        os.environ.pop("OPENROUTER_REASONING_OFF", None)
        self.assertNotIn("reasoning", llm.build_request("secde", CATALOG["clips"]))

    def test_reasoning_disabled_when_env_set(self):
        os.environ["OPENROUTER_REASONING_OFF"] = "1"
        self.assertEqual(llm.build_request("secde", CATALOG["clips"])["reasoning"], {"enabled": False})


class TestUsageAndCost(unittest.TestCase):
    def test_choose_returns_choice_and_usage(self):
        post, sent = fake_post({"clip_id": "SECDE_01", "confidence": 0.8, "reason": "secde"},
                               {"prompt_tokens": 900, "completion_tokens": 20, "cost": 0.00012})
        out = llm.openrouter_choose("secde", CATALOG["clips"], api_key="k", post=post)
        self.assertEqual(out["clip_id"], "SECDE_01")
        self.assertEqual(out["_usage"], {"prompt_tokens": 900, "completion_tokens": 20, "cost_usd": 0.00012})
        self.assertIn("response_format", sent["body"])

    def test_cost_estimated_from_prices_when_provider_omits_it(self):
        post, _ = fake_post({"clip_id": "SECDE_01", "confidence": 0.8, "reason": "x"},
                            {"prompt_tokens": 1_000_000, "completion_tokens": 0})
        out = llm.openrouter_choose("secde", CATALOG["clips"], api_key="k", post=post,
                                    price_in_per_m=0.05, price_out_per_m=0.10)
        self.assertAlmostEqual(out["_usage"]["cost_usd"], 0.05)

    def test_empty_content_raises_clear_llm_error(self):
        """Model içerik yerine null döndürürse anlaşılır bir LLMError fırlatılır (AttributeError değil)."""
        def post(url, body, headers, timeout):
            return {"choices": [{"message": {"content": None, "reasoning": "uzun düşünce..."}, "finish_reason": "length"}],
                    "usage": {"prompt_tokens": 1500, "completion_tokens": 80}}
        with self.assertRaises(llm.LLMError) as ctx:
            llm.openrouter_choose("gülersem", CATALOG["clips"], api_key="k", post=post)
        self.assertIn("boş içerik", str(ctx.exception))
        self.assertIn("length", str(ctx.exception))

    def test_router_exposes_usage_without_leaking_it_into_the_answer(self):
        def chooser(q, clips):
            return {"clip_id": "ABDEST_02", "confidence": 0.7, "reason": "gülmek",
                    "_usage": {"prompt_tokens": 850, "completion_tokens": 15, "cost_usd": 0.0001}}
        router = Router(CATALOG, use_llm=True, llm=chooser)
        r = router.route("namazda gülersem ne olur")
        self.assertEqual(r["layer"], "llm")
        self.assertNotIn("_usage", r)
        self.assertEqual(router.last_usage["prompt_tokens"], 850)
        router.route("Abdest nasıl alınır?")  # anahtar kelime: LLM çağrısı yok, maliyet 0
        self.assertEqual(router.last_usage, {"prompt_tokens": 0, "completion_tokens": 0, "cost_usd": 0.0})


if __name__ == "__main__":
    unittest.main()
