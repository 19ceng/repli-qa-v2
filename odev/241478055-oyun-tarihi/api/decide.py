"""Vercel serverless fonksiyonu: POST /api/decide {"query": "..."} -> SPEC §3 JSON. Anahtar yalnızca sunucu ortamında."""
import importlib.util
import json
from http.server import BaseHTTPRequestHandler
from pathlib import Path

# Bu dosyanın adı da "decide": "import decide" kendini döndürebilirdi; motor dosya yolundan, ayrı adla yüklenir.
_spec = importlib.util.spec_from_file_location("karar_motoru", Path(__file__).resolve().parent.parent / "src" / "decide.py")
decide = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(decide)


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
