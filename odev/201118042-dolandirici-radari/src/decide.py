"""Dolandırıcılık Radarı karar motoru (JEV System One).

Hiçbir içerik üretmez: her zaman catalog.json'daki bir clip_id seçer.
"""
import re
import time

from src.prelayer import MAX_LEN, is_attack, mask_numbers, normalize

ALLOWED_KEYS = ("clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "tokens", "cost_usd")


_LINK = re.compile(r"(https?://\S+|www\.\S+)", re.IGNORECASE)


def clean_reason(reason):
    """reason yalnızca kısa bir gerekçe: link, satır sonu ve 160 karakter üstü atılır."""
    text = _LINK.sub("", str(reason or ""))
    text = re.sub(r"\s+", " ", text).strip()
    return text[:160]


def clean_tokens(tokens):
    tokens = tokens if isinstance(tokens, dict) else {}
    out = {}
    for k in ("input", "output"):
        try:
            out[k] = max(0, int(tokens.get(k, 0)))
        except (TypeError, ValueError):
            out[k] = 0
    return out


def _result(clip_id, confidence, reason, layer, started, catalog, tokens=None, cost=0.0):
    try:
        cost = max(0.0, float(cost))
    except (TypeError, ValueError):
        cost = 0.0
    return {
        "clip_id": clip_id,
        "confidence": round(max(0.0, min(1.0, float(confidence))), 2),
        "reason": clean_reason(reason),
        "fallback": clip_id == catalog["fallback_clip_id"],
        "layer": layer,
        "latency_ms": int((time.perf_counter() - started) * 1000),
        "tokens": clean_tokens(tokens),
        "cost_usd": round(cost, 6),
    }


def _fallback(catalog, reason, started, tokens=None, cost=0.0):
    return _result(catalog["fallback_clip_id"], 0.0, reason, "fallback", started, catalog, tokens, cost)


LLM_MIN_CONFIDENCE = 0.5


def llm_choices(catalog):
    """LLM'e giden tek bilgi: clip_id + title + tags (SPEC §5). Fallback klibi de seçilebilir."""
    return [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in catalog["clips"]]


def _ask_llm(query, catalog, llm, started):
    if llm is None:
        return _fallback(catalog, "llm_yok", started)
    try:
        answer = llm(query, llm_choices(catalog))
    except TimeoutError:
        return _fallback(catalog, "llm_zaman_asimi", started)
    except OSError as exc:  # ağ hatası; "timed out" mesajı da zaman aşımıdır
        reason = "llm_zaman_asimi" if "timed out" in str(exc).lower() else "llm_hata"
        return _fallback(catalog, reason, started)
    except Exception:  # API hatası, bozuk JSON vb.: sistem çökmez
        return _fallback(catalog, "llm_hata", started)
    if not isinstance(answer, dict):
        return _fallback(catalog, "llm_gecersiz_cevap", started)
    tokens = answer.get("tokens")
    cost = answer.get("cost_usd", 0.0)
    cid = answer.get("clip_id")
    valid = {c["clip_id"] for c in catalog["clips"]}
    if cid not in valid:
        return _fallback(catalog, "katalog_disi_clip_id", started, tokens, cost)
    if cid == catalog["fallback_clip_id"]:
        return _fallback(catalog, "llm_emin_degil", started, tokens, cost)
    try:
        conf = float(answer.get("confidence", 0))
    except (TypeError, ValueError):
        return _fallback(catalog, "llm_gecersiz_guven", started, tokens, cost)
    if conf < LLM_MIN_CONFIDENCE:
        return _fallback(catalog, "llm_dusuk_guven", started, tokens, cost)
    return _result(cid, conf, answer.get("reason", ""), "llm", started, catalog, tokens, cost)


def decide(query, catalog, llm=None):
    started = time.perf_counter()
    if not isinstance(query, str) or not query.strip():
        return _fallback(catalog, "bos_girdi", started)
    if len(query) > MAX_LEN:
        return _fallback(catalog, "cok_uzun_girdi", started)
    masked = mask_numbers(query)
    if is_attack(normalize(masked)):
        return _fallback(catalog, "saldiri_kalibi", started)
    return _ask_llm(masked, catalog, llm, started)
