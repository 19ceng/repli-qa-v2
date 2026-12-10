from http.server import BaseHTTPRequestHandler

from src.http_api import route_request


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        route_request(self)
