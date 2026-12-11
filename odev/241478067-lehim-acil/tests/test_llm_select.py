"""LLM seçici sözleşmesi: prompt yalnızca soru + clip_id/title/tags taşır, çıktı enum ile kısıtlıdır."""

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from decision import CATALOG  # noqa: E402
from llm_select import build_prompt, gemini_body, openrouter_body  # noqa: E402

QUERY = "havyanın ucu parlamıyor"


class PromptContractTests(unittest.TestCase):
    def test_prompt_carries_only_id_title_tags(self):
        prompt = build_prompt(CATALOG)
        for cid, clip in CATALOG.items():
            self.assertIn(cid, prompt)
            self.assertIn(clip["title"], prompt)
            self.assertNotIn(clip["transcript"][:40], prompt)
            self.assertNotIn(clip["source_url"], prompt)

    def test_gemini_output_is_enum_of_clip_ids(self):
        body = gemini_body(QUERY, CATALOG)
        cfg = body["generationConfig"]
        self.assertEqual(cfg["responseMimeType"], "text/x.enum")
        self.assertEqual(sorted(cfg["responseSchema"]["enum"]), sorted(CATALOG))
        self.assertEqual(body["contents"][0]["parts"][0]["text"], QUERY)

    def test_openrouter_output_is_enum_of_clip_ids(self):
        body = openrouter_body(QUERY, CATALOG, "qwen/x")
        schema = body["response_format"]["json_schema"]["schema"]
        self.assertEqual(sorted(schema["properties"]["clip_id"]["enum"]), sorted(CATALOG))
        self.assertEqual(schema["required"], ["clip_id"])
        self.assertFalse(schema["additionalProperties"])
        self.assertEqual(body["messages"][-1], {"role": "user", "content": QUERY})
        self.assertNotIn("transcript", json.dumps(body))


if __name__ == "__main__":
    unittest.main()
