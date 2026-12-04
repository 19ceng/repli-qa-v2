"""TDD-3 · Hafif LLM seçici (SPEC §5): istemde yalnız soru + clip_id/title/tags, enum şeması, token ve maliyet."""

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from llm import OpenRouterClient  # noqa: E402
from router import Router  # noqa: E402

AMBIGUOUS = "Elektrik gitti, salon da ısınıyor"


class SpyLLM:
    def __init__(self, answer):
        self.answer, self.seen = answer, None

    def __call__(self, query, candidates):
        self.seen = (query, candidates)
        return self.answer


class FakeClient(OpenRouterClient):
    """Ağa çıkmaz: gönderilen gövdeleri kaydeder, sıradaki sahte yanıtı döner."""

    def __init__(self, replies):
        super().__init__(api_key="test", model="test/model")
        self.replies, self.bodies = list(replies), []

    def _post(self, body):
        self.bodies.append(body)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply


def ok_payload(clip_id, prompt=120, completion=12, cost=0.0):
    return {"choices": [{"message": {"content": json.dumps({"clip_id": clip_id, "confidence": 0.8, "reason": "r"})}}],
            "usage": {"prompt_tokens": prompt, "completion_tokens": completion, "cost": cost}}


class TestPromptIsMinimal(unittest.TestCase):
    def test_candidates_are_only_id_title_tags(self):
        spy = SpyLLM({"clip_id": "GUC_YEDEK"})
        Router(llm=spy).route(AMBIGUOUS)
        query, candidates = spy.seen
        self.assertEqual(query, AMBIGUOUS)
        self.assertTrue(candidates)
        for c in candidates:
            self.assertEqual(set(c), {"clip_id", "title", "tags"})
        self.assertNotIn("LOOP_TARAMA", [c["clip_id"] for c in candidates])

    def test_request_body_has_no_transcripts_and_enum_schema(self):
        client = FakeClient([ok_payload("GUC_YEDEK")])
        Router(llm=client).route(AMBIGUOUS)
        body = client.bodies[0]
        text = json.dumps(body, ensure_ascii=False)
        self.assertNotIn("transcript", text)
        self.assertNotIn("Tesisteki pompa odası", text)  # bir klibin transkript cümlesi istemde olmamalı
        schema = body["response_format"]["json_schema"]["schema"]
        enum = schema["properties"]["clip_id"]["enum"]
        self.assertIn("GUC_YEDEK", enum)
        self.assertIn("SYS_KAPSAM_DISI", enum)
        self.assertNotIn("LOOP_TARAMA", enum)


class TestSchemaFallbackAndCost(unittest.TestCase):
    def test_model_without_schema_support_is_retried_without_schema(self):
        client = FakeClient([RuntimeError("HTTP 400: response_format json_schema not supported"),
                             ok_payload("SOG_KORIDOR")])
        out = Router(llm=client).route(AMBIGUOUS)
        self.assertEqual(out["clip_id"], "SOG_KORIDOR")
        self.assertIn("response_format", client.bodies[0])
        self.assertNotIn("response_format", client.bodies[1])

    def test_tokens_and_cost_are_reported(self):
        client = FakeClient([ok_payload("GUC_YEDEK", prompt=300, completion=20, cost=0.00004)])
        out = Router(llm=client).route(AMBIGUOUS)
        self.assertEqual(out["layer"], "llm")
        self.assertEqual(out["tokens"], {"prompt": 300, "completion": 20})
        self.assertAlmostEqual(out["cost_usd"], 0.00004)


if __name__ == "__main__":
    unittest.main()
