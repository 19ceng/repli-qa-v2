"""Canlı yayın (Vercel serverless) uç noktası: api/route.py. API anahtarı istemciye hiç gitmez."""

import importlib.util
import json
import os
import re
import unittest
from http.server import BaseHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = ROOT / "api" / "route.py"


def load_api():
    spec = importlib.util.spec_from_file_location("api_route", API)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestServerlessEndpoint(unittest.TestCase):
    def setUp(self):
        os.environ.pop("OPENROUTER_API_KEY", None)
        self.api = load_api()

    def test_vercel_handler_class_exists(self):
        self.assertTrue(issubclass(self.api.handler, BaseHTTPRequestHandler))

    def test_post_returns_contract_json(self):
        code, data = self.api.handle_post(json.dumps({"query": "Secdede ne diyorum?"}).encode())
        self.assertEqual(code, 200)
        self.assertEqual(data["clip_id"], "SECDE_01")
        self.assertEqual(data["layer"], "keyword")

    def test_bad_body_never_crashes(self):
        for body in [b"", b"not json", b"[]", json.dumps({"query": 5}).encode()]:
            with self.subTest(body=body):
                code, data = self.api.handle_post(body)
                self.assertEqual(code, 200)
                self.assertEqual(data["clip_id"], "FALLBACK_01")

    def test_status_reports_llm_without_exposing_key(self):
        os.environ["OPENROUTER_API_KEY"] = "sk-or-v1-gizli"
        st = load_api().status()
        self.assertTrue(st["llm"])
        self.assertNotIn("sk-or", json.dumps(st))
        os.environ.pop("OPENROUTER_API_KEY")


class TestDeployConfigAndClient(unittest.TestCase):
    def test_vercel_config_bundles_catalog_and_src(self):
        cfg = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
        include = cfg["functions"]["api/route.py"]["includeFiles"]
        self.assertIn("catalog.json", include)
        self.assertIn("src/", include)

    def test_client_never_contains_api_key_or_calls_llm_directly(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertNotIn("openrouter.ai", html)
        self.assertNotIn("OPENROUTER_API_KEY", html)
        self.assertIsNone(re.search(r"sk-or-[A-Za-z0-9-]+", html))
        self.assertIn('fetch("/api/route"', html)

    def test_client_shows_source_link_layer_and_latency(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        for el in ('id="srcLink"', 'id="mLayer"', 'id="mLat"'):
            self.assertIn(el, html)


if __name__ == "__main__":
    unittest.main()
