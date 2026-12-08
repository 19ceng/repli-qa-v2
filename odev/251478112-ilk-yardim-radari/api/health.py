"""GET /api/health -> whether the LLM selector is configured (never exposes the key)."""

from http.server import BaseHTTPRequestHandler

from api._shared import APP, send


class handler(BaseHTTPRequestHandler):  # noqa: N801
    def do_GET(self):  # noqa: N802
        send(self, *APP.handle_health())
