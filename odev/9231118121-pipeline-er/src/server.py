#!/usr/bin/env python3
"""Local dev server that mirrors the Vercel layout: / -> index.html, /api/route -> api/route.py."""

from __future__ import annotations

import os
import sys
from http import HTTPStatus
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from api.route import handler as RouteHandler  # noqa: E402

INDEX = ROOT / "index.html"


class LocalHandler(RouteHandler):
    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html"):
            html = INDEX.read_bytes()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(html)))
            self.end_headers()
            self.wfile.write(html)
        elif path == "/api/route":
            super().do_GET()
        else:
            self._json(HTTPStatus.NOT_FOUND, {"error": "not found"})

    def do_POST(self):
        if self.path.split("?", 1)[0] != "/api/route":
            return self._json(HTTPStatus.NOT_FOUND, {"error": "not found"})
        super().do_POST()


def main() -> None:
    port = int(os.getenv("PORT", "8000"))
    server = ThreadingHTTPServer(("127.0.0.1", port), LocalHandler)
    print(f"Pipeline ER v2 on http://127.0.0.1:{port}  (Stage 2 {'ON' if os.getenv('OPENROUTER_API_KEY') else 'OFF: no key'})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
