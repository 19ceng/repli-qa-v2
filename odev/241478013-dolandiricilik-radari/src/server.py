#!/usr/bin/env python3
"""Yerel geliştirme sunucusu — Vercel'deki düzenin aynısı (statik dosyalar + /api/decide).

    python src/server.py   → http://127.0.0.1:8000
"""

import json
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from service import ROOT, config, handle_decide  # noqa: E402

STATIC_OK = ("/", "/index.html", "/catalog.json", "/favicon.svg")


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
        path = self.path.split("?", 1)[0]
        if path == "/api/decide":
            return self._json(200, config())
        if path in STATIC_OK or path.startswith("/klipler/"):
            return super().do_GET()
        self._json(404, {"error": "bulunamadı"})

    def do_POST(self):
        if self.path != "/api/decide":
            return self._json(404, {"error": "bulunamadı"})
        length = min(int(self.headers.get("Content-Length") or 0), 10_000)
        self._json(*handle_decide(self.rfile.read(length), self.client_address[0]))

    def log_message(self, fmt, *args):
        if args and "/api/decide" in str(args[0]):
            sys.stderr.write(fmt % args + "\n")


if __name__ == "__main__":
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8", errors="replace")
    port = int(os.environ.get("PORT", "8000"))
    c = config()
    print(f"Dolandırıcılık Radarı → http://127.0.0.1:{port} · LLM: {c['model'] or 'kapalı (yalnız anahtar kelime)'}")
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
