"""Yerel sunucu ve Vercel fonksiyonunun ortak HTTP katmanı.

Yanıtta yalnızca katalogdaki kayıtlar döner: karar + seçilen klibin katalog kaydı + öneriler.
"""

from __future__ import annotations

import time
from typing import Optional

import router

PUBLIC_FIELDS = ("clip_id", "category", "title", "source_url", "video_id", "channel", "video_title",
                 "start_s", "end_s", "transcript", "transcript_source", "tags", "animation", "steps")

_CATALOG: Optional[dict] = None
_CLIENT = None


def catalog() -> dict:
    global _CATALOG
    if _CATALOG is None:
        _CATALOG = router.load_catalog()
    return _CATALOG


def client():
    global _CLIENT
    if _CLIENT is None:
        router.load_dotenv()
        _CLIENT = router.client_from_env() or False
    return _CLIENT or None


def public(clip: dict) -> dict:
    return {k: clip[k] for k in PUBLIC_FIELDS if k in clip}


def health() -> dict:
    c = client()
    cat = catalog()
    return {"ok": True, "llm": bool(c), "model": getattr(c, "model", None),
            "clips": len(router.answer_clips(cat)), "domain": cat.get("domain")}


NARROW_Q = "Hangisine benziyor?"


def triage_for(question: str, decision: dict, cat: dict, alts: list) -> Optional[dict]:
    """Sabit soru ağacı + nereden başlanacağı. Metin üretilmez: etiketler ağaçtan ya da klip başlığından."""
    tree = cat.get("triage")
    if not tree:
        return None
    labels = {o["clip_id"]: o["label"] for room in tree["options"] for o in room["options"]}
    norm = router.normalize(question)
    narrow = None
    if decision["layer"] != "guard":
        for sym in tree.get("symptoms", []):
            if any(k in norm for k in sym["keys"]):
                narrow = {"question": sym["question"], "options": sym["options"]}
                break
    if narrow is None and decision["layer"] != "guard" and len(alts) >= 2:  # belirti birden çok klibe uyuyor
        narrow = {"question": NARROW_Q,
                  "options": [{"label": labels.get(a["clip_id"], a["title"]), "clip_id": a["clip_id"]} for a in alts[:5]]}
    return {**tree, "start": router.room_of(norm, cat), "narrow": narrow}


def handle(question: str) -> dict:
    t0 = time.perf_counter()
    cat = catalog()
    decision = router.route(question or "", cat, client())
    by_id = {c["clip_id"]: c for c in cat["clips"]}
    alts, triage = [], None
    if decision["clip_id"] == cat["fallbacks"]["unsure"]:
        alts = [public(by_id[i]) for i in router.suggest(question or "", cat)]
        triage = triage_for(question or "", decision, cat, alts)
    return {"decision": decision, "clip": public(by_id[decision["clip_id"]]), "alternatives": alts, "triage": triage,
            "server_ms": round((time.perf_counter() - t0) * 1000, 2)}


def clip_by_id(clip_id: str) -> Optional[dict]:
    c = next((c for c in catalog()["clips"] if c["clip_id"] == clip_id), None)
    return public(c) if c else None
