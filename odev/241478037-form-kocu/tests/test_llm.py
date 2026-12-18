"""LLM seçici adaptörü testleri: ağa çıkmaz, sahte HTTP açıcı kullanır."""
import io
import json
import os
import unittest

from src.form_kocu.llm import OpenRouterSelector, build_request, parse_response
from src.form_kocu.router import FALLBACK_ID, route
from tests.test_router import load_mini


class FakeResp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def fake_opener(content, usage=None):
    body = {"choices": [{"message": {"content": content}}],
            "usage": usage or {"prompt_tokens": 100, "completion_tokens": 10, "cost": 0.00002}}

    def _open(req, timeout):
        _open.last = json.loads(req.data.decode("utf-8"))
        _open.timeout = timeout
        return FakeResp(json.dumps(body).encode("utf-8"))
    return _open


def choices():
    return [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in load_mini()]


class TestIstem(unittest.TestCase):
    def test_istem_yalnizca_soru_ve_id_baslik_etiket(self):
        body = build_request("kreatin?", choices(), "google/gemini-3.1-flash-lite")
        metin = json.dumps(body["messages"], ensure_ascii=False)
        self.assertIn("KREATIN_01", metin)
        self.assertNotIn("Günde 3-5 gram yeterli", metin, "transcript isteme girmemeli")
        self.assertNotIn("youtube.com", metin, "kaynak linki isteme girmemeli")

    def test_cikti_enum_ile_kisitli(self):
        body = build_request("x", choices(), "google/gemini-3.1-flash-lite")
        schema = body["response_format"]["json_schema"]["schema"]
        self.assertEqual(schema["properties"]["clip_id"]["enum"], ["SQUAT_FORM_01", "KREATIN_01", "FALLBACK_01"])
        self.assertFalse(schema["additionalProperties"])
        self.assertTrue(body["provider"]["require_parameters"])

    def test_reasoning_parametresi_yalniz_dusunen_modellere(self):
        self.assertIn("reasoning", build_request("x", choices(), "google/gemini-3.1-flash-lite"))
        self.assertNotIn("reasoning", build_request("x", choices(), "meta-llama/llama-4-scout"))


class TestCevapAyristirma(unittest.TestCase):
    def test_gecerli_cevap_ve_maliyet(self):
        sel = OpenRouterSelector(api_key="test", opener=fake_opener('{"clip_id":"KREATIN_01","confidence":0.9,"reason":"k"}'))
        os.environ.pop("FORM_KOCU_OFFLINE", None)
        try:
            pick = sel("kreatin ne zaman", choices())
        finally:
            os.environ["FORM_KOCU_OFFLINE"] = "1"
        self.assertEqual(pick["clip_id"], "KREATIN_01")
        self.assertEqual(pick["usage"], {"prompt_tokens": 100, "completion_tokens": 10, "cost_usd": 0.00002})

    def test_bozuk_json_valueerror(self):
        with self.assertRaises(ValueError):
            parse_response({"choices": [{"message": {"content": "kreatin klibi derim"}}]})
        with self.assertRaises(ValueError):
            parse_response({"error": "x"})

    def test_semayi_yok_sayan_saglayici_fallbacke_duser(self):
        # Gerçekte görüldü: Qwen/Alibaba "clip_id" yerine "clip" anahtarı döndürdü.
        sel = OpenRouterSelector(api_key="test", opener=fake_opener('{"clip":"KREATIN_01","reason":"k"}'))
        os.environ.pop("FORM_KOCU_OFFLINE", None)
        try:
            out = route("bacağım çok ince kalıyor", load_mini(), llm=sel)
        finally:
            os.environ["FORM_KOCU_OFFLINE"] = "1"
        self.assertEqual(out["clip_id"], FALLBACK_ID)
        self.assertEqual(out["layer"], "fallback")

    def test_anahtar_yoksa_hata_ve_fallback(self):
        sel = OpenRouterSelector(api_key="", opener=fake_opener("{}"))
        sel.api_key = ""
        out = route("bacağım çok ince kalıyor", load_mini(), llm=sel)
        self.assertEqual(out["clip_id"], FALLBACK_ID)


class TestToplamZamanAsimi(unittest.TestCase):
    @unittest.expectedFailure  # KIRMIZI: urllib timeout'u işlem başına; toplam süre 3 sn'yi aşıyor
    def test_toplam_sure_siniri(self):
        import time as _t

        def yavas(req, timeout):
            _t.sleep(0.6)  # her biri timeout'un altında ama toplamı üstünde kalan yavaş sunucu
            return FakeResp(b'{"choices":[{"message":{"content":"{}"}}]}')
        sel = OpenRouterSelector(api_key="test", timeout=0.2, opener=yavas)
        os.environ.pop("FORM_KOCU_OFFLINE", None)
        t0 = _t.perf_counter()
        try:
            with self.assertRaises(TimeoutError):
                sel("x", choices())
        finally:
            os.environ["FORM_KOCU_OFFLINE"] = "1"
        self.assertLess(_t.perf_counter() - t0, 0.45)


if __name__ == "__main__":
    unittest.main()
