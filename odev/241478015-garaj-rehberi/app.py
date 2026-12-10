import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from src.http_api import route_request

ROOT = Path(__file__).resolve().parent


def load_env():
    path = ROOT / ".env"
    if path.is_file():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            key, sep, value = line.partition("=")
            if sep and key.strip() in {"OPENROUTER_API_KEY", "OPENROUTER_MODEL"}:
                os.environ.setdefault(key.strip(), value.strip())


class LocalHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "public"), **kwargs)

    def translate_path(self, path):
        if urlsplit(path).path == "/catalog.json":
            return str(ROOT / "catalog.json")
        return super().translate_path(path)

    def do_POST(self):
        if self.path == "/api/route":
            route_request(self)
        else:
            self.send_error(404)


if __name__ == "__main__":
    load_env()
    with ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "8765"))), LocalHandler) as server:
        print(f"Garaj Rehberi http://127.0.0.1:{server.server_port}", flush=True)
        server.serve_forever()
