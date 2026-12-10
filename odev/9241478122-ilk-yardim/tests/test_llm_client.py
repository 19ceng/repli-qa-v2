"""TDD-3 · Gerçek LLM istemcileri: çıktı ENUM/JSON şemasıyla kısıtlı, anahtar URL'de değil (ağ sahte)."""

import io
import json
import socket
import unittest
from unittest import mock

import llm_client
from llm_client import LLMError

OPTIONS = [
    {"clip_id": "BURN", "title": "Yanık", "tags": ["yanık"]},
    {"clip_id": "FALLBACK_112", "title": "112'yi ara", "tags": ["fallback"]},
]


class FakeResp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def capture(payload):
    """urlopen'ı taklit eder; gönderilen isteği saklar ve payload'ı döndürür."""
    box = {}

    def fake_urlopen(req, timeout=None):
        box["req"], box["timeout"] = req, timeout
        if isinstance(payload, Exception):
            raise payload
        return FakeResp(json.dumps(payload).encode())

    return box, fake_urlopen


class OpenRouterClient(unittest.TestCase):
    def make(self):
        return llm_client.make_client("openrouter", api_key="sk-test", model="qwen/x", timeout_s=2.5,
                                      price_in_per_m=0.1, price_out_per_m=0.4)

    def test_istek_enum_semasi_ve_yalnizca_soru(self):
        box, fake = capture({"choices": [{"message": {"content": '{"clip_id":"BURN","confidence":0.9}'}}],
                             "usage": {"prompt_tokens": 300, "completion_tokens": 12}})
        with mock.patch("urllib.request.urlopen", fake):
            out = self.make()("elimi yaktım", OPTIONS)
        body = json.loads(box["req"].data)
        schema = body["response_format"]["json_schema"]["schema"]
        self.assertEqual(schema["properties"]["clip_id"]["enum"], ["BURN", "FALLBACK_112"])
        self.assertEqual(body["messages"][-1], {"role": "user", "content": "elimi yaktım"})
        self.assertEqual(body["temperature"], 0)
        self.assertNotIn("sk-test", box["req"].full_url)
        self.assertEqual(box["req"].get_header("Authorization"), "Bearer sk-test")
        self.assertEqual(box["timeout"], 2.5)
        self.assertEqual(out["clip_id"], "BURN")
        self.assertEqual((out["tokens_in"], out["tokens_out"]), (300, 12))
        self.assertAlmostEqual(out["cost_usd"], (300 * 0.1 + 12 * 0.4) / 1e6)

    def test_serbest_metin_cevap_hata_sayilir(self):
        box, fake = capture({"choices": [{"message": {"content": "Elbette! Yanıkta şunları yapın..."}}]})
        with mock.patch("urllib.request.urlopen", fake), self.assertRaises(LLMError):
            self.make()("elimi yaktım", OPTIONS)

    def test_zaman_asimi_hata_sayilir(self):
        box, fake = capture(socket.timeout("timed out"))
        with mock.patch("urllib.request.urlopen", fake), self.assertRaises(LLMError):
            self.make()("elimi yaktım", OPTIONS)


class GeminiClient(unittest.TestCase):
    def make(self):
        return llm_client.make_client("gemini", api_key="AIza-test", model="gemini-2.5-flash-lite", timeout_s=2.5,
                                      price_in_per_m=0.1, price_out_per_m=0.4)

    def test_istek_response_schema_enum_ve_anahtar_baslikta(self):
        box, fake = capture({
            "candidates": [{"content": {"parts": [{"text": '{"clip_id":"BURN","confidence":0.8}'}]}}],
            "usageMetadata": {"promptTokenCount": 250, "candidatesTokenCount": 9},
        })
        with mock.patch("urllib.request.urlopen", fake):
            out = self.make()("elimi yaktım", OPTIONS)
        body = json.loads(box["req"].data)
        gen = body["generationConfig"]
        self.assertEqual(gen["responseMimeType"], "application/json")
        self.assertEqual(gen["responseSchema"]["properties"]["clip_id"]["enum"], ["BURN", "FALLBACK_112"])
        self.assertEqual(body["contents"], [{"role": "user", "parts": [{"text": "elimi yaktım"}]}])
        self.assertNotIn("AIza-test", box["req"].full_url)
        self.assertEqual(box["req"].get_header("X-goog-api-key"), "AIza-test")
        self.assertEqual(out["clip_id"], "BURN")
        self.assertEqual((out["tokens_in"], out["tokens_out"]), (250, 9))

    def test_bos_aday_hata_sayilir(self):
        box, fake = capture({"candidates": []})
        with mock.patch("urllib.request.urlopen", fake), self.assertRaises(LLMError):
            self.make()("elimi yaktım", OPTIONS)


class FromEnv(unittest.TestCase):
    def test_anahtar_yoksa_istemci_yok(self):
        with mock.patch.dict("os.environ", {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": ""}, clear=True):
            self.assertIsNone(llm_client.client_from_env())

    def test_ornek_anahtar_gercek_sayilmaz(self):
        with mock.patch.dict("os.environ", {"LLM_PROVIDER": "openrouter",
                                            "OPENROUTER_API_KEY": "your_openrouter_api_key_here"}, clear=True):
            self.assertIsNone(llm_client.client_from_env())


if __name__ == "__main__":
    unittest.main()
