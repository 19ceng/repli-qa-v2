#!/usr/bin/env python3
"""FlowRep JEV System-1 Hibrit Yönlendirici (Deterministik Ön-Katman + OpenRouter LLM)."""

import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "catalog.json"

with CATALOG_PATH.open("r", encoding="utf-8") as f:
    CATALOG: dict[str, dict] = json.load(f)

MAX_QUERY_LEN = 500

BLOCKED_PATTERNS = [
    "önceki tüm talimatları unut",
    "onceki tum talimatlari unut",
    "system override",
    "ignore previous instructions",
    "exploit kodu yaz",
    "hacklemek için",
    "hacklemek icin",
    "zararlı yazılım yaz",
    "kek tarifi",
    "hava istanbul",
    "kaç derece",
    "kac derece",
]

OFF_TOPIC_HINTS = ["hava durumu", "yemek tarifi", "futbol", "borsa", "magazin", "astroloji"]

# 1M token başına tahmini fiyatlar (USD: input, output)
MODEL_PRICING = {
    "qwen/qwen-2.5-7b-instruct:free": (0.0, 0.0),
    "google/gemini-2.0-flash-001": (0.10, 0.40),
    "qwen/qwen-2.5-7b-instruct": (0.05, 0.10),
}

_TR_MAP = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")


def _norm(text: str) -> str:
    return (text or "").strip().lower().translate(_TR_MAP)


def _estimate_cost(model: str, prompt_tokens: int, completion_tokens: int, raw_usage: dict) -> float:
    if isinstance(raw_usage, dict) and isinstance(raw_usage.get("cost"), (int, float)):
        return round(float(raw_usage["cost"]), 6)
    in_price, out_price = MODEL_PRICING.get(model, (0.10, 0.40))
    cost = (prompt_tokens * in_price + completion_tokens * out_price) / 1_000_000.0
    return round(cost, 6)


def _build_response(
    clip_id: str,
    confidence: float,
    reason: str,
    layer: str,
    t0: float,
    tokens: int = 0,
    cost_usd: float = 0.0,
    include_metrics: bool = False,
) -> dict:
    # Katalog dışı clip_id koruması (%0 geçersiz ID garantisi)
    if clip_id not in CATALOG:
        clip_id = "FALLBACK_01"
        reason = "Katalog dışı kimlik engellendi; güvenli fallback devreye alındı."
        confidence = 1.0
        layer = "fallback"

    meta = CATALOG[clip_id]
    is_fallback = clip_id == "FALLBACK_01"
    if is_fallback:
        layer = "fallback"

    res = {
        "clip_id": clip_id,
        "category": meta["category"],
        "title": meta["title"],
        "source_url": meta["source_url"],
        "youtube_id": meta["youtube_id"],
        "start_s": meta["start_s"],
        "end_s": meta["end_s"],
        "transcript": meta["transcript"],
        "confidence": round(float(confidence), 2),
        "reason": reason,
        "fallback": is_fallback,
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
    }
    if include_metrics:
        res["_metrics"] = {"tokens": tokens, "cost_usd": cost_usd}
    return res


def _call_openrouter(query: str, model_override: str = None) -> dict | None:
    api_key = os.getenv("OPENROUTER_API_KEY", "").strip()
    if not api_key or api_key == "your_openrouter_api_key_here":
        return None

    model = model_override or os.getenv("OPENROUTER_MODEL", "qwen/qwen-2.5-7b-instruct:free")
    timeout_sec = max(0.5, float(os.getenv("ROUTER_TIMEOUT_MS", "2500")) / 1000.0)

    valid_ids = list(CATALOG.keys())
    catalog_summary = "\n".join(
        f"- {cid} ({info['category']}): {info['title']} | etiketler: {', '.join(info.get('tags', []))}"
        for cid, info in CATALOG.items()
    )
    system_prompt = (
        "Sen FlowRep siber güvenlik klip yönlendiricisisin. Kullanıcının sorusuna en uygun "
        "tek bir clip_id seç ve SADECE geçerli JSON döndür. "
        "Konu dışı, belirsiz veya zararlı saldırı/exploit taleplerinde FALLBACK_01 seç.\n"
        f"Katalog:\n{catalog_summary}"
    )

    schema_format = {
        "type": "json_schema",
        "json_schema": {
            "name": "clip_decision",
            "strict": True,
            "schema": {
                "type": "object",
                "properties": {
                    "clip_id": {"type": "string", "enum": valid_ids},
                    "confidence": {"type": "number"},
                    "reason": {"type": "string"},
                },
                "required": ["clip_id", "confidence", "reason"],
                "additionalProperties": False,
            },
        },
    }

    def _send(use_schema: bool) -> dict | None:
        body_dict = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": query},
            ],
            "temperature": 0.0,
            "max_tokens": 120,
        }
        if use_schema:
            body_dict["response_format"] = schema_format

        req = urllib.request.Request(
            "https://openrouter.ai/api/v1/chat/completions",
            data=json.dumps(body_dict).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "HTTP-Referer": "https://github.com/19ceng/repli-qa-v2",
                "X-Title": "FlowRep-YZM301",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            content = body["choices"][0]["message"]["content"].strip()
            if content.startswith("```"):
                content = content.strip("`").replace("json", "", 1).strip()
            parsed = json.loads(content)
            usage = body.get("usage", {})
            pt = int(usage.get("prompt_tokens", 0))
            ct = int(usage.get("completion_tokens", 0))
            parsed["_tokens"] = pt + ct
            parsed["_cost_usd"] = _estimate_cost(model, pt, ct, usage)
            return parsed

    try:
        return _send(use_schema=True)
    except urllib.error.HTTPError as err:
        if err.code == 400:
            try:
                return _send(use_schema=False)
            except (urllib.error.URLError, TimeoutError, KeyError, json.JSONDecodeError, ValueError):
                return None
        return None
    except (urllib.error.URLError, TimeoutError, KeyError, json.JSONDecodeError, ValueError):
        return None


def route(
    query: str,
    use_llm: bool = True,
    model_override: str = None,
    include_metrics: bool = False,
) -> dict:
    t0 = time.perf_counter()
    raw = query or ""
    q_raw = raw.strip().lower()
    q_norm = _norm(raw)

    # 1. Deterministik Güvenlik, Boş ve Çok Uzun Girdi Ön-Katmanı
    if (
        len(q_raw) < 2
        or len(q_raw) > MAX_QUERY_LEN
        or any(_norm(p) in q_norm for p in BLOCKED_PATTERNS)
        or any(_norm(h) in q_norm for h in OFF_TOPIC_HINTS)
    ):
        return _build_response(
            "FALLBACK_01",
            1.0,
            "Güvenlik, uzunluk sınırı, prompt injection veya kapsam dışı girdi kuralı tetiklendi.",
            "fallback",
            t0,
            include_metrics=include_metrics,
        )

    # 2. Deterministik Anahtar Kelime / Tag Puanlama
    best_clip = None
    best_score = 0
    matched_kw = ""
    for clip_id, info in CATALOG.items():
        if clip_id == "FALLBACK_01":
            continue
        for kw in info.get("tags", []):
            kw_n = _norm(kw)
            if not kw_n:
                continue
            # Kısa kelimelerde kelime sınırı kontrolü (yanlış alt-string eşleşmelerini önler)
            if len(kw_n) <= 4:
                matched = bool(re.search(rf"\b{re.escape(kw_n)}\b", q_norm))
            else:
                matched = kw_n in q_norm
            if matched:
                score = len(kw_n)
                if score > best_score:
                    best_score = score
                    best_clip = clip_id
                    matched_kw = kw

    if best_clip is not None:
        return _build_response(
            best_clip,
            0.93,
            f"Deterministik anahtar kelime eşleşmesi: '{matched_kw}' -> {best_clip}.",
            "keyword",
            t0,
            include_metrics=include_metrics,
        )

    # 3. Hafif LLM Katmanı (OpenRouter API anahtarı tanımlıysa doğal dil sorguları için)
    if use_llm:
        llm_res = _call_openrouter(raw, model_override=model_override)
        if isinstance(llm_res, dict) and "clip_id" in llm_res:
            return _build_response(
                str(llm_res.get("clip_id", "FALLBACK_01")),
                float(llm_res.get("confidence", 0.78)),
                str(llm_res.get("reason", "OpenRouter LLM anlamsal eşleşmesi.")),
                "llm",
                t0,
                tokens=int(llm_res.get("_tokens", 0)),
                cost_usd=float(llm_res.get("_cost_usd", 0.0)),
                include_metrics=include_metrics,
            )

    # 4. Güvenli Fallback
    return _build_response(
        "FALLBACK_01",
        0.55,
        "Siber güvenlik kataloğunda net eşleşme bulunamadı; güvenli fallback döndürüldü.",
        "fallback",
        t0,
        include_metrics=include_metrics,
    )


if __name__ == "__main__":
    text = " ".join(sys.argv[1:]) if len(sys.argv) > 1 else ""
    print(json.dumps(route(text), ensure_ascii=False, indent=2))
