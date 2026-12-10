"""Vercel serverless fonksiyonu: POST /api/route. API anahtarı yalnızca burada (sunucuda) okunur."""

import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

import http_api  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        http_api.do_post(self)

    def do_GET(self):
        http_api.method_not_allowed(self)

    def log_message(self, *args):  # sorgular sağlık verisi içerebilir: loglanmaz
        pass
