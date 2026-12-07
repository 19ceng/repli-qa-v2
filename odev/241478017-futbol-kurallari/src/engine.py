"""JEV System One karar motoru — Üretmez, yalnızca `catalog.json` içinden klip seçer.

CLI:
    python -m src.engine "taç atışından direkt ofsayt olur mu?"
    python -m src.engine --keyword-only "penaltıda kaleci çizgiden çıkarsa ne olur?"
"""
from __future__ import annotations

import argparse
import json
import time
from functools import lru_cache
from pathlib import Path
from typing import Any

from . import rules
from .catalog import DEFAULT_CATALOG, Catalog, load_catalog
from .config import Settings
from .llm import LLMCaller, LLMResult, call_openrouter
from .validate import clean_reason, parse_llm_choice, validate_decision

_ZERO_USAGE = {"prompt_tokens": 0, "completion_tokens": 0, "cost_usd": 0.0}


@lru_cache(maxsize=4)
def _cached_catalog(path_str: str) -> Catalog:
    return load_catalog(Path(path_str))


def get_default_catalog() -> Catalog:
    return _cached_catalog(str(DEFAULT_CATALOG))


def _finalize(
    *,
    catalog: Catalog,
    clip_id: str,
    confidence: float,
    reason: str,
    layer: str,
    llm_status: str,
    usage: dict[str, int | float] | None,
    t0: float,
    user_input: str = "",
) -> dict[str, Any]:
    """Yalnızca 8 sözleşme alanını projekte et ve son doğrulamadan geçir."""
    payload = {
        "clip_id": clip_id,
        "confidence": round(float(confidence), 3),
        "reason": clean_reason(reason, user_input=user_input),
        "fallback": clip_id == catalog.fallback_clip_id,
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        "llm_status": llm_status,
        "usage": dict(usage) if usage is not None else dict(_ZERO_USAGE),
    }
    if not validate_decision(payload, catalog):
        return payload

    return {
        "clip_id": catalog.fallback_clip_id,
        "confidence": 0.0,
        "reason": "Son sözleşme doğrulaması nedeniyle güvenli yedek klip seçildi.",
        "fallback": True,
        "layer": "fallback",
        "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        "llm_status": "invalid_choice",
        "usage": dict(_ZERO_USAGE),
    }


def decide(
    question: Any,
    *,
    catalog: Catalog | None = None,
    settings: Settings | None = None,
    llm: LLMCaller | None = None,
    use_llm: bool | None = None,
) -> dict[str, Any]:
    """Soruya karşılık gelen hazır `clip_id`'yi seç; hiçbir girdide içerik üretmez veya çökmez."""
    t0 = time.perf_counter()
    cat = catalog or get_default_catalog()
    cfg = settings or Settings.from_env()
    raw = question if isinstance(question, str) else ""

    # Aşama 1a — Girdi ve güvenlik kapıları (LLM'e gitmez)
    hit = rules.check_guards(raw, cfg.max_input_chars)
    if hit is not None:
        guard_reasons = {
            "empty": "Ön katman: boş soru gönderildi.",
            "too_short": "Ön katman: soru çok kısa.",
            "too_long": f"Ön katman: soru {cfg.max_input_chars} karakter sınırını aştı.",
        }
        reason = guard_reasons.get(hit.code, f"Ön katman: güvenlik/injection kalıbı engellendi ({hit.code}).")
        return _finalize(
            catalog=cat,
            clip_id=cat.fallback_clip_id,
            confidence=0.0,
            reason=reason,
            layer="keyword",
            llm_status="not_called",
            usage=None,
            t0=t0,
        )

    # Aşama 1b — Anahtar kelime skorlama ve alan dışı kontrolü
    kw = rules.score_keywords(raw, cat)
    if kw.offtopic and kw.domain_hits == 0:
        return _finalize(
            catalog=cat,
            clip_id=cat.fallback_clip_id,
            confidence=0.0,
            reason="Ön katman: futbol kuralları dışı konu tespit edildi.",
            layer="keyword",
            llm_status="not_called",
            usage=None,
            t0=t0,
        )

    if kw.clip_id and kw.confidence >= cfg.keyword_fast_threshold:
        tags_str = ", ".join(kw.matched_tags[:4])
        return _finalize(
            catalog=cat,
            clip_id=kw.clip_id,
            confidence=kw.confidence,
            reason=f"keyword: [{tags_str}] eşleşti (skor {kw.top_score:.1f}).",
            layer="keyword",
            llm_status="not_called",
            usage=None,
            t0=t0,
        )

    # Aşama 2 — Hafif LLM seçici (yalnızca clip_id enum seçimi)
    llm_status = "not_called"
    usage = dict(_ZERO_USAGE)
    should_call = (use_llm is True) or (use_llm is None and (llm is not None or cfg.llm_enabled))
    if should_call:
        caller = llm or call_openrouter
        try:
            resp: LLMResult = caller(raw, cat, cfg)
        except TimeoutError:
            resp = LLMResult("timeout")
        except Exception:
            resp = LLMResult("network_error")

        usage = resp.usage_dict()
        if resp.status == "ok":
            parsed, vstatus = parse_llm_choice(resp.raw_text, cat, cfg.llm_min_confidence, user_input=raw)
            if parsed is not None:
                return _finalize(
                    catalog=cat,
                    clip_id=parsed["clip_id"],
                    confidence=parsed["confidence"],
                    reason=f"llm ({cfg.model}): {parsed['reason']}",
                    layer="llm",
                    llm_status="ok",
                    usage=usage,
                    t0=t0,
                    user_input=raw,
                )
            llm_status = vstatus
        else:
            llm_status = resp.status
    elif use_llm is None and not cfg.llm_enabled:
        llm_status = "no_key"

    # Yalnızca anahtar kelime modunda (--keyword-only) veya anahtar yokken orta güvenli adayı değerlendir;
    # gerçek LLM hatası / zaman aşımı / katalog dışı seçimde Kural 4 gereği doğrudan yedek klibi oynat.
    if llm_status in ("not_called", "no_key") and kw.clip_id and kw.confidence >= cfg.keyword_min:
        tags_str = ", ".join(kw.matched_tags[:4])
        chosen_layer = "keyword" if use_llm is False else "fallback"
        return _finalize(
            catalog=cat,
            clip_id=kw.clip_id,
            confidence=kw.confidence,
            reason=f"{chosen_layer} ({llm_status}): [{tags_str}] eşleşti.",
            layer=chosen_layer,
            llm_status=llm_status,
            usage=usage,
            t0=t0,
        )

    return _finalize(
        catalog=cat,
        clip_id=cat.fallback_clip_id,
        confidence=0.0,
        reason=f"Güvenli fallback ({llm_status}): yedek klip seçildi.",
        layer="fallback",
        llm_status=llm_status,
        usage=usage,
        t0=t0,
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Futbol Kuralları Klip Seçicisi (JEV System One)")
    parser.add_argument("question", nargs="?", default="", help="Kullanıcı sorusu")
    parser.add_argument("--keyword-only", action="store_true", help="LLM katmanını kapat")
    args = parser.parse_args(argv)
    result = decide(args.question, use_llm=False if args.keyword_only else None)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
