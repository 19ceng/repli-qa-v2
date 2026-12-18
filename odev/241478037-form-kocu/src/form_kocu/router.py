"""Karar motoru (JEV System One tarzı): katalogdan klip SEÇER, hiçbir içerik üretmez."""
import copy
import time

from . import guard, keyword

FALLBACK_ID = "FALLBACK_01"
REASON_MAX = 140


def _result(clip_id, confidence, reason, layer, t0):
    return {
        "clip_id": clip_id,
        "confidence": round(float(confidence), 3),
        "reason": str(reason)[:REASON_MAX],
        "fallback": clip_id == FALLBACK_ID,
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
    }


def _fallback(reason, t0):
    return _result(FALLBACK_ID, 1.0, reason, "fallback", t0)


ZERO_USAGE = {"prompt_tokens": 0, "completion_tokens": 0, "cost_usd": 0.0}


def decide(query, catalog, llm=None):
    """(sözleşme, kullanım) döner. Katmanlar: guard -> keyword -> llm -> fallback."""
    t0 = time.perf_counter()
    ok, why = guard.check(query)
    if not ok:
        return _fallback(why, t0), dict(ZERO_USAGE)
    q = query.strip()
    kw = keyword.match(q, catalog)
    if kw:
        return _result(kw["clip_id"], kw["confidence"], kw["reason"], "keyword", t0), dict(ZERO_USAGE)
    if llm is None:
        return _fallback("Anahtar kelime eşleşmesi yok (yalnız-keyword modu).", t0), dict(ZERO_USAGE)
    ids = {c["clip_id"] for c in catalog}
    choices = [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in catalog]
    try:
        pick = llm(q, choices)
    except Exception as exc:  # zaman aşımı, HTTP hatası, bozuk JSON: sistem çökmez
        return _fallback(f"LLM hatası ({type(exc).__name__}); güvenli fallback.", t0), dict(ZERO_USAGE)
    usage = pick.get("usage") or dict(ZERO_USAGE)
    clip_id = pick.get("clip_id")
    if clip_id not in ids:
        return _fallback(f"LLM katalog dışı kimlik döndürdü ({str(clip_id)[:30]}); güvenli fallback.", t0), usage
    if clip_id == FALLBACK_ID:
        return _result(clip_id, pick.get("confidence", 0.5), pick.get("reason", "") or "Alan dışı soru.", "llm", t0), usage
    return _result(clip_id, pick.get("confidence", 0.5), pick.get("reason", ""), "llm", t0), usage


def route(query, catalog, llm=None):
    """Soruyu katalogdaki bir clip_id'ye eşler. Dönen nesne SPEC.md §4 sözleşmesidir."""
    return decide(query, catalog, llm=llm)[0]


def serve(query, catalog, llm=None):
    """API'nin döndürdüğü nesne: SPEC §4 sözleşmesi + katalogdaki klip kaydının kopyası.

    Üretim yasağı burada uygulanır: LLM ne döndürürse döndürsün, dışarı yalnızca sözleşme
    alanları ve catalog.json'daki kaydın değiştirilmemiş kopyası çıkar.
    """
    decision, usage = decide(query, catalog, llm=llm)
    by_id = {c["clip_id"]: c for c in catalog}
    out = {k: decision[k] for k in ("clip_id", "confidence", "reason", "fallback", "layer", "latency_ms")}
    out["clip"] = copy.deepcopy(by_id[decision["clip_id"]])
    out["usage"] = usage
    return out
