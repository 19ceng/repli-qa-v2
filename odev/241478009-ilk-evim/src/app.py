"""Yerel sunucu (src/server.py) ve Vercel fonksiyonlarının (api/*.py) ortak giriş noktası."""

import json

from router import CATALOG, llm_from_env, route

_LLM = None
_LLM_LOADED = False
MAX_BODY = 4096


def get_llm():
    global _LLM, _LLM_LOADED
    if not _LLM_LOADED:
        _LLM, _LLM_LOADED = llm_from_env(), True
    return _LLM


def public_catalog() -> dict:
    """Arayüzün oynatabileceği her şey: katalog kayıtları (anahtar kelimeler hariç)."""
    llm = get_llm()
    clips = [{k: v for k, v in c.items() if k != "keywords"} for c in CATALOG["clips"]]
    return {"domain": CATALOG["domain"], "wait_loop": CATALOG["wait_loop"], "clips": clips,
            "llm": llm.name if llm else None}


def route_from_body(raw: bytes) -> tuple[int, dict]:
    try:
        query = str(json.loads(raw[:MAX_BODY] or b"{}").get("query", ""))[:500]
    except (ValueError, AttributeError):
        return 400, {"error": "geçersiz JSON"}
    return 200, route(query, llm=get_llm())


def send_json(handler, code: int, obj) -> None:
    """BaseHTTPRequestHandler'a JSON yaz (yerel sunucu ve Vercel fonksiyonları)."""
    body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
    handler.send_response(code)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)
