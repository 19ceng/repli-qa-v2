"""TDD-6 · HTTP sözleşmesi: Vercel fonksiyonu (api/route.py) gerçek bir yerel sunucuda (SPEC §4, §7.6)."""

import importlib.util
import json
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

from tests import ROOT
import router


def load_vercel_handler():
    spec = importlib.util.spec_from_file_location("vercel_route", ROOT / "api" / "route.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.handler


class HttpContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls._saved = router._ENV_CLIENT
        router._ENV_CLIENT = None  # testte ağa çıkılmaz: LLM kapalı
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), load_vercel_handler())
        cls.url = f"http://127.0.0.1:{cls.server.server_address[1]}/api/route"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        router._ENV_CLIENT = cls._saved

    def post(self, raw: bytes):
        req = urllib.request.Request(self.url, data=raw, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=5) as r:
                return r.status, r.headers.get("Content-Type"), json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, e.headers.get("Content-Type"), json.loads(e.read() or b"{}")

    def test_post_karar_ve_katalog_kaydi(self):
        status, ctype, body = self.post(json.dumps({"query": "burnum kanıyor"}).encode())
        self.assertEqual(status, 200)
        self.assertIn("application/json", ctype)
        self.assertEqual(set(body), {"decision", "clip"})
        self.assertEqual(body["decision"]["clip_id"], "NOSEBLEED")
        self.assertEqual(body["decision"]["layer"], "keyword")
        self.assertEqual(body["clip"]["clip_id"], "NOSEBLEED")

    def test_bozuk_json_cokmez_fallback_doner(self):
        for raw in [b"bu json degil", b"[]", b'{"q": 1}', b'{"query": 42}']:
            with self.subTest(raw=raw):
                status, _, body = self.post(raw)
                self.assertEqual(status, 200)
                self.assertEqual(body["decision"]["clip_id"], "FALLBACK_112")

    def test_cok_buyuk_govde_413(self):
        status, _, _ = self.post(b'{"query": "' + b"a" * 20000 + b'"}')
        self.assertEqual(status, 413)

    def test_get_405(self):
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            urllib.request.urlopen(self.url, timeout=5)
        self.assertEqual(ctx.exception.code, 405)


if __name__ == "__main__":
    unittest.main()
