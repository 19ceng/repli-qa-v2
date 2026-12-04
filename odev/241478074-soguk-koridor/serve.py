#!/usr/bin/env python3
"""Yerel sunucu (yalnız stdlib): arayüz, katalog, bekleme döngüsü ve /api/route — Vercel ile aynı davranış.

  python3 serve.py          → http://127.0.0.1:8000
"""

import json
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from app import LLM, route_body, status  # noqa: E402

SERVED = {"index.html", "catalog.json", "klipler/LOOP_TARAMA.mp4"}  # .env ve kaynak kod asla sunulmaz


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?", 1)[0].lstrip("/") or "index.html"
        if path == "api/route":
            return self._json(200, status())
        if path in SERVED:
            self.path = "/" + path
            return super().do_GET()
        self.send_error(404)

    def do_POST(self):
        if self.path != "/api/route":
            return self.send_error(404)
        code, obj = route_body(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 4096)))
        if code == 200:
            print(f"[route] {obj['layer']:>8} {obj['clip_id']:<18} {obj['latency_ms']:>8.2f} ms")
        self._json(code, obj)

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    mode = f"kural + LLM ({LLM.model})" if LLM else "yalnız kural (OPENROUTER_API_KEY yok)"
    print(f"Soğuk Koridor → http://127.0.0.1:{port}  · mod: {mode}")
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
