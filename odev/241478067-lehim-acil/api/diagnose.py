"""Vercel serverless uç noktası: GET /api/diagnose?s=mat_gri,kopru&kart=smd&havya=ayarli&q=serbest+metin

?meta=1 -> sayfanın belirti/bağlam listesini döndürür (tek kaynak: teshis.json).
Deterministik: LLM, anahtar veya ağ çağrısı yok.
"""

import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from diagnose import TESHIS, diagnose, map_text  # noqa: E402

MAX_SYMPTOMS = 30
META = {
    "symptoms": [{k: s[k] for k in ("id", "label", "group", "risk", "defect")} for s in TESHIS["symptoms"]],
    "context": {k: {"values": v["values"], "default": v["default"], "labels": v["labels"]}
                for k, v in TESHIS["context"].items()},
    "phases": TESHIS["phases"],
}


def run(qs: dict) -> dict:
    first = lambda k: qs.get(k, [""])[0]  # noqa: E731
    symptoms = [s for s in first("s").split(",") if s][:MAX_SYMPTOMS]
    from_text = map_text(first("q")) if first("q") else []
    result = diagnose(symptoms + from_text, {"kart": first("kart"), "havya": first("havya")})
    result["from_text"] = from_text
    return result


class handler(BaseHTTPRequestHandler):  # Vercel Python çalışma zamanı bu adı arar
    def _send(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "public, max-age=300")  # deterministik: önbelleklenebilir
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        qs = parse_qs(urlparse(self.path).query)
        self._send(200, META if qs.get("meta") else run(qs))

    def log_message(self, *args) -> None:
        pass
