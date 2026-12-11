"""Lehim Acil v2 karar katmanı: deterministik aşama -> hafif LLM seçici -> güvenli fallback."""

import json
import re
import time
from pathlib import Path

CATALOG_PATH = Path(__file__).resolve().parent.parent / "catalog.json"
_DATA = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
CATALOG = {c["clip_id"]: c for c in _DATA["clips"]}
FALLBACK = _DATA["fallback_clip_id"]

MIN_LEN, MAX_LEN = 2, 400
_TR = str.maketrans("çğıöşüâîû", "cgiosuaiu")


def normalize(text: str) -> str:
    """Küçük harf + Türkçe karakter sadeleştirme: 'Köprü' ve 'kopru' aynı olur."""
    text = text.replace("İ", "i").replace("I", "ı").lower().translate(_TR)
    return " ".join(re.findall(r"[a-z0-9]+", text))


def guard(query: str, norm: str):
    """Aşama 1a: LLM'e hiç gitmeden reddedilecek girdiler. Neden metni ya da None döner."""
    if len(norm.replace(" ", "")) < MIN_LEN:
        return "Boş veya çok kısa girdi; LLM çağrılmadı."
    return None


def _result(clip_id, layer, reason, started, tokens=0, cost=0.0):
    """Üretim yasağı: klip alanları yalnızca katalogdan kopyalanır, dışarıdan içerik eklenmez."""
    clip = CATALOG[clip_id]
    return {
        "clip_id": clip_id,
        "youtube_id": clip["youtube_id"],
        "start_s": clip["start_s"],
        "end_s": clip["end_s"],
        "title": clip["title"],
        "source_url": clip["source_url"],
        "layer": layer,
        "reason": reason,
        "latency_ms": round((time.perf_counter() - started) * 1000, 2),
        "tokens": tokens,
        "cost_usd": cost,
    }


def decide(query, selector=None):
    started = time.perf_counter()
    query = query if isinstance(query, str) else ""
    norm = normalize(query)
    blocked = guard(query, norm)
    if blocked:
        return _result(FALLBACK, "fallback", blocked, started)
    if selector is not None:
        try:
            answer = selector(query, CATALOG)
            clip_id = answer["clip_id"]
            if not isinstance(clip_id, str) or clip_id not in CATALOG:
                raise ValueError("katalog dışı clip_id")
            return _result(clip_id, "llm", "LLM seçimi: katalogda '" + CATALOG[clip_id]["title"] + "'.", started)
        except Exception:
            pass
    return _result(FALLBACK, "fallback", "Güvenli fallback.", started)
