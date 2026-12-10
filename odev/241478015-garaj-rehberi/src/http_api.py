import json

from src.decision import route
from src.provider import configured_model


def route_request(handler):
    try:
        size = int(handler.headers.get("Content-Length", "0"))
        if not 0 < size <= 4096:
            raise ValueError
        body = json.loads(handler.rfile.read(size))
        question = body["question"]
        if not isinstance(question, str):
            raise ValueError
    except (ValueError, KeyError, TypeError):
        status, result = 400, {"error": "Bir soru gönder."}
    else:
        status, result = 200, route(question, configured_model())
    payload = json.dumps(result, ensure_ascii=False).encode()
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("Content-Length", str(len(payload)))
    handler.end_headers()
    handler.wfile.write(payload)
