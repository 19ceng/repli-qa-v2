"""HTTP servisi: canlıdaki /api/decide ile aynı kod yolu."""
import json
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

from src.decide import ALLOWED_KEYS
from src.service import handle_decide
from tests.helpers import CLIP_IDS, FALLBACK


def no_llm(**kw):
    return None


class HandleDecideTests(unittest.TestCase):
    def test_returns_only_contract(self):
        status, body = handle_decide(json.dumps({"query": "kargonuz teslim edilemedi linke tıkladım"}).encode(), no_llm)
        self.assertEqual(status, 200)
        self.assertEqual(set(body), set(ALLOWED_KEYS))
        self.assertEqual(body["clip_id"], "KARGO_SMS_LINK")

    def test_bad_json_and_big_body(self):
        self.assertEqual(handle_decide(b"{bozuk", no_llm)[0], 400)
        self.assertEqual(handle_decide(None, no_llm)[0], 413)
        self.assertEqual(handle_decide(b"x" * 5000, no_llm)[0], 413)

    def test_without_key_vague_query_falls_back(self):
        status, body = handle_decide(json.dumps({"query": "bir mesaj geldi bakar mısın"}).encode(), no_llm)
        self.assertEqual((status, body["clip_id"], body["reason"]), (200, FALLBACK, "llm_yok"))


class LocalServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import os
        os.environ.pop("GEMINI_API_KEY", None)
        from server import LocalHandler
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), LocalHandler)
        cls.base = f"http://127.0.0.1:{cls.httpd.server_address[1]}"
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()

    def test_post_decide(self):
        req = urllib.request.Request(self.base + "/api/decide", data=json.dumps({"query": "bankadan arıyoruz 2'ye basın dediler"}).encode(),
                                     headers={"Content-Type": "application/json"})
        body = json.loads(urllib.request.urlopen(req).read())
        self.assertEqual(body["clip_id"], "BANKA_2YE_BAS")
        self.assertIn(body["clip_id"], CLIP_IDS)

    def test_static_and_404(self):
        self.assertIn(b"<html", urllib.request.urlopen(self.base + "/").read()[:200].lower())
        cat = json.loads(urllib.request.urlopen(self.base + "/catalog.json").read())
        self.assertGreaterEqual(len(cat["clips"]), 21)
        for path in ["/yok", "/server.py", "/.env"]:
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(self.base + path)
            self.assertEqual(ctx.exception.code, 404)


if __name__ == "__main__":
    unittest.main()
