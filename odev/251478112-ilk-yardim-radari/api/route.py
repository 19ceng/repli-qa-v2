"""POST /api/route  {"query": "..."}  ->  decision contract (a catalog reference, never generated content)."""

from http.server import BaseHTTPRequestHandler

from api._shared import APP, client_ip, send


class handler(BaseHTTPRequestHandler):  # noqa: N801 (name required by Vercel)
    def do_POST(self):  # noqa: N802
        try:
            length = int(self.headers.get("content-length") or 0)
        except ValueError:
            length = -1
        if length < 0 or length > 64 * 1024:
            return send(self, 413 if length > 0 else 400, {"error": "geçersiz istek boyutu"})
        status, body = APP.handle_route(self.rfile.read(length), client_ip(self))
        send(self, status, body)

    def do_GET(self):  # noqa: N802
        send(self, 405, {"error": "POST kullanın"})
