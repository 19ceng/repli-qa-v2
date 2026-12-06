"""Vercel serverless uç noktası: POST /api/route {"query": "..."} -> yönlendirici JSON çıktısı.

GET /api/route -> {"llm": true|false}  (LLM katmanı açık mı; anahtarın kendisi asla dönmez)
OPENROUTER_API_KEY yalnızca Vercel ortam değişkeninde durur, tarayıcıya hiç gönderilmez.
"""

import json
import os
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from router import Router, load_catalog  # noqa: E402

MAX_BODY = 4000
_CATALOG = load_catalog()
_ROUTERS: dict[bool, Router] = {}


def _llm_enabled() -> bool:
    key = os.environ.get("OPENROUTER_API_KEY", "")
    return bool(key) and not key.startswith("your_")


def _router() -> Router:
    use_llm = _llm_enabled()
    if use_llm not in _ROUTERS:  # soğuk başlangıçta bir kez kurulur, sonraki isteklerde yeniden kullanılır
        _ROUTERS[use_llm] = Router(_CATALOG, use_llm=use_llm)
    return _ROUTERS[use_llm]


def status() -> dict:
    return {"llm": _llm_enabled()}


def handle_post(body: bytes) -> tuple[int, dict]:
    try:
        data = json.loads(body[:MAX_BODY] or b"{}")
        query = data.get("query", "") if isinstance(data, dict) else ""
    except (ValueError, UnicodeDecodeError):
        query = ""
    if not isinstance(query, str):
        query = ""
    return 200, _router().route(query)


class handler(BaseHTTPRequestHandler):  # Vercel Python çalışma zamanı bu sınıfı arar
    def _send(self, code: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._send(200, status())

    def do_POST(self):
        length = min(int(self.headers.get("Content-Length", 0) or 0), MAX_BODY)
        code, payload = handle_post(self.rfile.read(length))
        self._send(code, payload)
