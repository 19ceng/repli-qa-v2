#!/usr/bin/env python3
"""Yerel geliştirme sunucusu: statik arayüz + POST /api/route (Vercel'dekiyle aynı kod).

  python src/server.py          → http://127.0.0.1:8000
"""

from __future__ import annotations

import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import http_api  # noqa: E402
from llm_client import load_env  # noqa: E402
from router import ROOT  # noqa: E402

PUBLIC = {"/", "/index.html", "/catalog.json"}


class DevHandler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path.split("?")[0] == "/api/route":
            return http_api.do_post(self)
        self.send_error(404)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/route":
            return http_api.method_not_allowed(self)
        if path not in PUBLIC and not path.startswith("/web/"):
            return self.send_error(404)  # src/, .env vb. sunulmaz
        super().do_GET()

    def log_message(self, fmt, *args):
        if self.command != "POST":  # sorgular loglanmaz
            super().log_message(fmt, *args)


if __name__ == "__main__":
    load_env(ROOT / ".env")
    port = int(os.environ.get("PORT", "8000"))
    print(f"http://127.0.0.1:{port}")
    ThreadingHTTPServer(("127.0.0.1", port), partial(DevHandler, directory=str(ROOT))).serve_forever()
