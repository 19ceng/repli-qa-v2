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


class RetryTests(unittest.TestCase):
    """Ücretsiz katmanda Gemini sık sık 503 (yoğun talep) dönüyor: süre kalmışsa bir kez yeniden denenir."""

    def _http_error(self, code):
        import io
        import urllib.error
        return urllib.error.HTTPError("u", code, "busy", {}, io.BytesIO(b"{}"))

    def test_retries_once_on_503_then_succeeds(self):
        calls = []

        def post(url, body, headers, timeout):
            calls.append(timeout)
            if len(calls) == 1:
                raise self._http_error(503)
            return fake_payload()

        llm = make_gemini(api_key="k", model="gemini-3.5-flash-lite", timeout=7, post=post)
        self.assertEqual(llm("x", llm_choices(CATALOG))["clip_id"], "BANKA_2YE_BAS")
        self.assertEqual(len(calls), 2)
        self.assertLess(calls[1], 7)  # ikinci deneme kalan süreyle sınırlı

    def test_does_not_retry_on_404_or_twice(self):
        for code, expected_calls in [(404, 1), (503, 2)]:
            calls = []

            def post(url, body, headers, timeout, code=code):
                calls.append(1)
                raise self._http_error(code)

            llm = make_gemini(api_key="k", timeout=7, post=post)
            with self.assertRaises(Exception):
                llm("x", llm_choices(CATALOG))
            self.assertEqual(len(calls), expected_calls, code)

    def test_default_model_and_price(self):
        from src.llm import DEFAULT_MODEL, PRICE_PER_M
        self.assertEqual(DEFAULT_MODEL, "gemini-3.5-flash-lite")
        self.assertEqual(PRICE_PER_M[DEFAULT_MODEL], (0.30, 2.50))


class BackupModelTests(unittest.TestCase):
    """Ana model 503/429 verirse yeniden deneme AYNI modele değil, ayrı kapasitesi olan yedek modele gider."""

    def _http_error(self, code):
        import io
        import urllib.error
        return urllib.error.HTTPError("u", code, "busy", {}, io.BytesIO(b"{}"))

    def test_503_switches_to_backup_model_and_prices_it(self):
        urls = []

        def post(url, body, headers, timeout):
            urls.append(url)
            if len(urls) == 1:
                raise self._http_error(503)
            return fake_payload(tin=1000, tout=20)

        llm = make_gemini(api_key="k", model="gemini-3.5-flash-lite",
                          backup_model="gemini-3.1-flash-lite", timeout=7, post=post)
        ans = llm("x", llm_choices(CATALOG))
        self.assertIn("gemini-3.5-flash-lite:generateContent", urls[0])
        self.assertIn("gemini-3.1-flash-lite:generateContent", urls[1])
        self.assertAlmostEqual(ans["cost_usd"], (1000 * 0.25 + 20 * 1.5) / 1e6)  # yedeğin fiyatı

    def test_default_backup_model(self):
        from src.llm import DEFAULT_BACKUP_MODEL
        self.assertEqual(DEFAULT_BACKUP_MODEL, "gemini-3.1-flash-lite")
        llm = make_gemini(api_key="k", post=lambda *a: fake_payload())
        self.assertEqual(llm.backup_model, "gemini-3.1-flash-lite")


class HedgeTests(unittest.TestCase):
    """Ana model hata vermeden yavaş kalırsa (ücretsiz katmanda sık), hedge_after saniye sonra
    yedek model paralel başlatılır; önce cevap veren kullanılır."""

    @unittest.expectedFailure
    def test_slow_primary_is_overtaken_by_backup(self):
        import time as _t

        def post(url, body, headers, timeout):
            if "gemini-3.5-flash-lite" in url:
                _t.sleep(0.8)
                return fake_payload(clip_id="BANKA_2YE_BAS")
            return fake_payload(clip_id="KARGO_SMS_LINK", tin=1000, tout=20)

        llm = make_gemini(api_key="k", model="gemini-3.5-flash-lite", backup_model="gemini-3.1-flash-lite",
                          timeout=3, hedge_after=0.1, post=post)
        started = _t.perf_counter()
        ans = llm("x", llm_choices(CATALOG))
        self.assertLess(_t.perf_counter() - started, 0.6)
        self.assertEqual(ans["clip_id"], "KARGO_SMS_LINK")
        self.assertAlmostEqual(ans["cost_usd"], (1000 * 0.25 + 20 * 1.5) / 1e6)

    @unittest.expectedFailure
    def test_fast_primary_does_not_start_backup(self):
        urls = []

        def post(url, body, headers, timeout):
            urls.append(url)
            return fake_payload()

        llm = make_gemini(api_key="k", timeout=3, hedge_after=0.5, post=post)
        llm("x", llm_choices(CATALOG))
        self.assertEqual(len(urls), 1)
