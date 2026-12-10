#!/usr/bin/env python3
"""Yerel geliştirme sunucusu: Vercel'deki düzenin aynısı (statik dosyalar + /api/route).

Kullanım: py server.py [--port 8000]
"""

from __future__ import annotations

import argparse
import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))
import service  # noqa: E402

STATIC = {"/", "/index.html"}
STATIC_PREFIX = ("/web/",)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def log_message(self, fmt, *args):  # sessiz
        pass

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/route":
            from urllib.parse import parse_qs, urlparse
            cid = parse_qs(urlparse(self.path).query).get("clip", [""])[0]
            if cid:
                clip = service.clip_by_id(cid)
                return self._json(200 if clip else 404, clip or {"error": "katalogda yok"})
            return self._json(200, service.health())
        if path in STATIC or path.startswith(STATIC_PREFIX):  # .env, src/ vb. asla servis edilmez
            return super().do_GET()
        self.send_error(404)

    def do_POST(self):
        if self.path.split("?")[0] != "/api/route":
            return self.send_error(404)
        n = min(int(self.headers.get("Content-Length") or 0), 4096)
        try:
            q = json.loads(self.rfile.read(n) or b"{}").get("q", "")
        except (ValueError, AttributeError):
            q = ""
        self._json(200, service.handle(str(q)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8000)
    a = ap.parse_args()
    h = service.health()
    print(f"Ev Tamiri Acil Hattı: http://localhost:{a.port}  ·  {h['clips']} klip  ·  LLM: {h['model'] or 'kapalı'}")
    ThreadingHTTPServer(("127.0.0.1", a.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
