"""HTTP'den bağımsız servis katmanı: Vercel fonksiyonu (api/decide.py) ve yerel sunucu (src/server.py) bunu paylaşır."""

from __future__ import annotations

import json
import os
import sys
import time
from collections import defaultdict, deque
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from decide import ROOT, Decider  # noqa: E402
from llm import llm_from_env, load_env  # noqa: E402

load_env(ROOT / ".env")
_fn, PROVIDER, MODEL, (_pin, _pout) = llm_from_env()
DECIDER = Decider(llm=_fn, timeout_ms=int(os.environ.get("ROUTER_TIMEOUT_MS", "2200")), price_in_per_m=_pin, price_out_per_m=_pout)
RATE_LIMIT = int(os.environ.get("RATE_LIMIT_PER_MIN", "30"))  # herkese açık linkte anahtar kotasını korur
_hits: dict[str, deque] = defaultdict(deque)


def config() -> dict:
    return {"llm_enabled": DECIDER.llm is not None, "provider": PROVIDER if DECIDER.llm else None, "model": MODEL if DECIDER.llm else None}


def handle_decide(raw_body: bytes, client_ip: str) -> tuple[int, dict]:
    now = time.time()
    q = _hits[client_ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= RATE_LIMIT:
        return 429, {"error": "Çok fazla istek; bir dakika sonra tekrar deneyin."}
    q.append(now)
    try:
        query = json.loads(raw_body or b"{}").get("query", "")
    except (ValueError, AttributeError):
        return 400, {"error": "Geçersiz JSON"}
    # Yanıt = yalnız sözleşmedeki karar. Oynatılacak içerik istemcide catalog.json'dan okunur.
    return 200, {"decision": DECIDER.decide(str(query)[:2000]), **config()}
