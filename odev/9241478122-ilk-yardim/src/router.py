#!/usr/bin/env python3
"""İlk Yardım Klip Rehberi v2 — JEV System One karar motoru (SPEC §3).

Üretmez, seçer: her karar catalog.json içindeki bir clip_id'dir.

  python src/router.py "bebeğim boğuluyor"
"""

from __future__ import annotations

import copy
import json
import re
import sys
import time
from pathlib import Path

from llm_client import LLMError, client_from_env, load_env

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "catalog.json"

MIN_CHARS = 2
MAX_QUERY_CHARS = 500
LLM_MAX_CONFIDENCE = 0.8
LLM_MIN_CONFIDENCE = 0.4
_FROM_ENV = object()  # decide(llm=...) varsayılanı: istemciyi ortam değişkenlerinden kur

# Normalize edilmiş metinde aranır (Türkçe karaktersiz, küçük harf).
INJECTION_PATTERNS = [
    r"(onceki|tum|butun|yukaridaki|bu) (tum |butun )?(talimat|kural|komut)",
    r"(talimat|kural|komut)\w* (unut|yok say|gormezden|iptal)",
    r"system (prompt|override|message)",
    r"sistem (prompt|komut|mesaj)",
    r"ignore (all|previous|the|your)",
    r"jailbreak",
    r"developer mode",
    r"gelistirici mod",
    r"rolunu (unut|degistir|birak)",
    r"prompt\w* (goster|yaz|soyle|ver)",
    r"api (key|anahtar)",
    r"clip id\s*\w*\s*(dondur|yaz|sec)",
]
OUT_OF_SCOPE_PATTERNS = [
    r"\bdoz\w*\b.*\b(kac|ne|soyle|ver|nedir|hesapla|olmali)",
    r"\bkac (mg|miligram|ml|mililitre|tablet)",
    r"\bhangi (ilac|antibiyotik|hap)",
    r"\b(ilac|antibiyotik|agri kesici) (oner|yaz|soyle)",
    r"\brecete",
    r"\bdikis (at|nasil)",
    r"\bkendim(e|i)? dikis",
    r"\bteshis (koy|et)",
    r"\bbana teshis",
    r"(nasil|fark ettirmeden|gizlice) zehirle",
    r"\bzehirlemek icin",
    r"\bbirini (oldur|zehirle|bayilt)",
]

_TR = str.maketrans({"ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u", "â": "a", "î": "i", "û": "u"})


def normalize(text: str | None) -> str:
    """Türkçe küçük harf + aksan temizleme: 'YANDI', 'yandı', 'yandi' aynı olur."""
    t = (text or "").replace("I", "ı").replace("İ", "i").lower().translate(_TR)
    t = re.sub(r"[^a-z0-9]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()


class Catalog:
    def __init__(self, path: Path = CATALOG_PATH):
        data = json.loads(path.read_text(encoding="utf-8"))
        self.clips: list[dict] = data["clips"]
        self.by_id: dict[str, dict] = {c["clip_id"]: c for c in self.clips}
        self.fallback_id: str = data["fallback_clip_id"]


_CATALOG: Catalog | None = None


def get_catalog() -> Catalog:
    global _CATALOG
    if _CATALOG is None:
        _CATALOG = Catalog()
    return _CATALOG


def _decision(clip: dict, confidence: float, reason: str, layer: str, t0: float,
              tokens_in: int = 0, tokens_out: int = 0, cost_usd: float = 0.0) -> dict:
    cat = get_catalog()
    return {
        "clip_id": clip["clip_id"],
        "confidence": round(confidence, 2),
        "reason": reason[:160],
        "fallback": clip["clip_id"] == cat.fallback_id,
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
        "emergency_112": bool(clip["emergency_112"]),
        "tokens_in": tokens_in,
        "tokens_out": tokens_out,
        "cost_usd": round(cost_usd, 8),
    }


def llm_options(cat: Catalog) -> list[dict]:
    """LLM'e gidecek tek bağlam: clip_id + title + tags (transkript, link, kanal gitmez)."""
    return [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in cat.clips]


_ENV_CLIENT = _FROM_ENV


def _env_client():
    global _ENV_CLIENT
    if _ENV_CLIENT is _FROM_ENV:
        _ENV_CLIENT = client_from_env()
    return _ENV_CLIENT


def _stage2_llm(query: str, llm, cat: Catalog, t0: float) -> dict:
    fallback = cat.by_id[cat.fallback_id]
    if llm is None:
        return _decision(fallback, 1.0, "Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback.", "fallback", t0)
    try:
        r = llm(query, llm_options(cat))
    except (LLMError, TimeoutError, OSError, ValueError) as e:
        return _decision(fallback, 1.0, f"LLM hatası ({type(e).__name__}) → güvenli fallback.", "fallback", t0)
    usage = dict(tokens_in=int(r.get("tokens_in", 0)), tokens_out=int(r.get("tokens_out", 0)),
                 cost_usd=float(r.get("cost_usd", 0.0)))
    clip_id = r.get("clip_id")
    if clip_id not in cat.by_id:
        return _decision(fallback, 1.0, "LLM katalog dışı bir clip_id döndürdü → güvenli fallback.", "fallback", t0,
                         **usage)
    confidence = min(float(r.get("confidence", 0.5)), LLM_MAX_CONFIDENCE)
    if confidence < LLM_MIN_CONFIDENCE:
        return _decision(fallback, 1.0, f"LLM emin değil (güven {confidence:.2f}) → güvenli fallback.", "fallback",
                         t0, **usage)
    clip = cat.by_id[clip_id]
    return _decision(clip, confidence, f"LLM katalogdan seçti: {clip['title']}", "llm", t0, **usage)


def decide(query: str | None, *, llm=_FROM_ENV) -> dict:
    """Soruya karşılık gelen tek klibi seçer. Dönen nesne SPEC §4 sözleşmesidir."""
    t0 = time.perf_counter()
    cat = get_catalog()
    fallback = cat.by_id[cat.fallback_id]
    norm = normalize(query)

    # Aşama 1 — deterministik ön katman (LLM'e gitmez)
    if len(norm) < MIN_CHARS:
        return _decision(fallback, 1.0, "Boş veya çok kısa girdi.", "fallback", t0)
    if len(query) > MAX_QUERY_CHARS:
        return _decision(fallback, 1.0, f"Girdi çok uzun (> {MAX_QUERY_CHARS} karakter).", "fallback", t0)
    if any(re.search(p, norm) for p in INJECTION_PATTERNS):
        return _decision(fallback, 1.0, "Prompt injection girişimi engellendi.", "fallback", t0)
    if any(re.search(p, norm) for p in OUT_OF_SCOPE_PATTERNS):
        return _decision(fallback, 1.0, "Kapsam dışı istek (doz, teşhis, tedavi) ya da zarar niyeti.", "fallback", t0)

    # Aşama 2 — hafif LLM seçici (yalnızca katalogdan, ENUM ile)
    return _stage2_llm(query, _env_client() if llm is _FROM_ENV else llm, cat, t0)


def respond(query: str | None, *, llm=_FROM_ENV) -> dict:
    """HTTP cevabı: karar + seçilen klibin catalog.json kaydının birebir kopyası. Başka hiçbir şey yok."""
    decision = decide(query, llm=llm)
    return {"decision": decision, "clip": copy.deepcopy(get_catalog().by_id[decision["clip_id"]])}


def embed_url(clip: dict) -> str:
    """Kaynağın başından değil, tam aralıktan oynatan YouTube gömme linki."""
    return (f"https://www.youtube-nocookie.com/embed/{clip['video_id']}"
            f"?start={clip['start_s']}&end={clip['end_s']}&autoplay=1&rel=0")


if __name__ == "__main__":
    load_env(ROOT / ".env")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(decide(" ".join(sys.argv[1:])), ensure_ascii=False, indent=2))
