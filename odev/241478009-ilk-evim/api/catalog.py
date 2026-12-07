"""Vercel serverless fonksiyonu: GET /api/catalog -> oynatılabilir katalog."""

from http.server import BaseHTTPRequestHandler

from _common import send_json  # noqa: E402
from app import public_catalog  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        send_json(self, 200, public_catalog())
