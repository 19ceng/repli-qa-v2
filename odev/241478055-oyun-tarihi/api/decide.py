"""Vercel serverless fonksiyonu: POST /api/decide {"query": "..."} -> SPEC §3 JSON. Anahtar yalnızca sunucu ortamında."""
import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import decide  # noqa: E402


def answer_for(raw_body: bytes) -> dict:
    try:
        query = str(json.loads(raw_body or b"{}").get("query", ""))
    except (ValueError, AttributeError):
        query = ""
    return decide.decide(query[:2000])  # 300+ karakter zaten Aşama 1'de fallback; 2000 sadece bellek sınırı


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        length = min(int(self.headers.get("Content-Length") or 0), 8192)
        body = json.dumps(answer_for(self.rfile.read(length)), ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
