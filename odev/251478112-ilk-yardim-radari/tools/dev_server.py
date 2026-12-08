"""Local stand-in for Vercel: serves the static files and the same /api handlers on http://localhost:8000.

    python tools/dev_server.py
"""

import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from api._shared import APP, client_ip, send  # noqa: E402

PUBLIC = {"/", "/index.html", "/catalog.json"}


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def end_headers(self):
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()

    def do_GET(self):  # noqa: N802
        path = self.path.split("?")[0]
        if path == "/api/health":
            return send(self, *APP.handle_health())
        if path not in PUBLIC:
            return send(self, 404, {"error": "bulunamadı"})
        return super().do_GET()

    def do_POST(self):  # noqa: N802
        if self.path.split("?")[0] != "/api/route":
            return send(self, 404, {"error": "bulunamadı"})
        length = int(self.headers.get("content-length") or 0)
        status, body = APP.handle_route(self.rfile.read(min(length, 64 * 1024)), client_ip(self))
        print(f"[route] {body.get('layer', status):<8} {body.get('clip_id', '')}", flush=True)
        send(self, status, body)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    print(f"İlk Yardım Radarı → http://localhost:{port}  (LLM: {APP.router.model or 'kapalı'})", flush=True)
    server.serve_forever()
