import os
import re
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

    def send_head(self):
        self.audio_bytes = None
        path = Path(self.translate_path(self.path))
        if path.suffix.lower() != ".mp3" or not path.is_file() or not self.headers.get("Range"):
            return super().send_head()
        size = path.stat().st_size
        requested = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers["Range"])
        if requested:
            start = int(requested[1])
            end = min(int(requested[2]), size - 1) if requested[2] else size - 1
            if start <= end:
                file = path.open("rb")
                file.seek(start)
                self.audio_bytes = end - start + 1
                self.send_response(206)
                self.send_header("Content-Type", "audio/mpeg")
                self.send_header("Content-Length", str(self.audio_bytes))
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                self.end_headers()
                return file
        self.send_response(416)
        self.send_header("Content-Range", f"bytes */{size}")
        self.send_header("Content-Length", "0")
        self.end_headers()
        return None

    def copyfile(self, source, outputfile):
        if self.audio_bytes is None:
            return super().copyfile(source, outputfile)
        remaining = self.audio_bytes
        while remaining:
            data = source.read(min(remaining, 64 * 1024))
            if not data:
                break
            outputfile.write(data)
            remaining -= len(data)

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
