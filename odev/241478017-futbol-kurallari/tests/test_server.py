"""Yerel sunucu (`app.py`), Vercel serverless uçları (`api/*`) ve Türkçe normalizasyon birim testleri."""
from __future__ import annotations

import io
import json
import unittest

import app as local_app
from api.health import handler as VercelHealthHandler
from api.route import handler as VercelRouteHandler
from src.catalog import DEFAULT_CATALOG, load_catalog
from src.normalize import normalize
from src.validate import DECISION_KEYS


def _call_handler(handler_cls, raw_req: bytes) -> tuple[int, bytes]:
    rfile = io.BytesIO(raw_req)
    wfile = io.BytesIO()

    class _FakeSock:
        def makefile(self, mode: str, *_a, **_kw):
            return rfile if "r" in mode else wfile

        def sendall(self, data: bytes) -> None:
            wfile.write(data)

    handler_cls(_FakeSock(), ("127.0.0.1", 0), None)
    head, _, body = wfile.getvalue().partition(b"\r\n\r\n")
    status = int(head.splitlines()[0].split()[1])
    return status, body


class TestServersAndVercelHandlers(unittest.TestCase):
    def setUp(self) -> None:
        self.cat = load_catalog(DEFAULT_CATALOG)

    def test_turkish_normalization(self) -> None:
        self.assertEqual(normalize("TAÇ'TAN İKİNCİ SARI IĞDIR"), "tactan ikinci sari igdir")

    def test_local_app_blocks_dotenv_and_serves_health(self) -> None:
        code_env, _ = _call_handler(local_app.FutbolHandler, b"GET /.env HTTP/1.1\r\nHost: localhost\r\n\r\n")
        self.assertEqual(code_env, 404)

        code_h, body_h = _call_handler(local_app.FutbolHandler, b"GET /api/health HTTP/1.1\r\nHost: localhost\r\n\r\n")
        self.assertEqual(code_h, 200)
        data = json.loads(body_h.decode("utf-8"))
        self.assertEqual(data["status"], "ok")
        self.assertNotIn("api_key", data)

    def test_vercel_serverless_health_and_route_handlers(self) -> None:
        code_vh, body_vh = _call_handler(VercelHealthHandler, b"GET /api/health HTTP/1.1\r\nHost: vercel\r\n\r\n")
        self.assertEqual(code_vh, 200)
        self.assertEqual(json.loads(body_vh.decode("utf-8"))["status"], "ok")

        payload = json.dumps({"question": "taçtan ofsayt olur mu?", "keyword_only": True}).encode("utf-8")
        req = (
            b"POST /api/route HTTP/1.1\r\nHost: vercel\r\nContent-Type: application/json\r\n"
            + f"Content-Length: {len(payload)}\r\n\r\n".encode("ascii")
            + payload
        )
        code_vr, body_vr = _call_handler(VercelRouteHandler, req)
        self.assertEqual(code_vr, 200)
        decision = json.loads(body_vr.decode("utf-8"))
        self.assertEqual(set(decision.keys()), set(DECISION_KEYS))
        self.assertEqual(decision["clip_id"], "OFSAYT_ISTISNA")
        self.assertIn(decision["clip_id"], self.cat.ids)


if __name__ == "__main__":
    unittest.main()
