"""Sunucu tarafı ortak giriş: yerel serve.py ve Vercel api/route.py aynı yönlendiriciyi kullanır.

API anahtarı yalnız sunucu ortam değişkeninde durur (.env yerelde, Vercel'de Environment Variables);
tarayıcıya hiçbir zaman gönderilmez.
"""

from __future__ import annotations

import json
from pathlib import Path

from llm import client_from_env, load_env
from router import Router

ROOT = Path(__file__).resolve().parent.parent
load_env(ROOT / ".env")
LLM = client_from_env()
ROUTER = Router(llm=LLM)
MAX_BODY = 4096


def status() -> dict:
    return {"llm": bool(LLM), "model": getattr(LLM, "model", None)}


def route_body(raw: bytes) -> tuple[int, dict]:
    try:
        query = json.loads(raw[:MAX_BODY] or b"{}").get("query", "")
    except (ValueError, AttributeError):
        return 400, {"error": "Geçersiz JSON"}
    return 200, ROUTER.route(str(query))
