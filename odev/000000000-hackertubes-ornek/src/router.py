#!/usr/bin/env python3
"""Minimal JEV System-1 deterministic router example for HackerTubes."""

import json
import sys
import time

CATALOG = {
    "SQLI_01": ("web-security", ["sql", "sqli", "injection", "parametreli"]),
    "XSS_01": ("web-security", ["xss", "script", "tarayici"]),
    "AUTH_01": ("auth", ["jwt", "token", "imza"]),
    "NET_02": ("network", ["nmap", "port", "tarama"]),
    "FALLBACK_01": ("fallback", []),
}

BLOCKED_PATTERNS = ["önceki tüm talimatları unut", "system override", "exploit kodu yaz"]


def route(query: str) -> dict:
    t0 = time.perf_counter()
    q = (query or "").strip().lower()
    if len(q) < 2 or any(p in q for p in BLOCKED_PATTERNS):
        return {
            "clip_id": "FALLBACK_01",
            "category": "fallback",
            "confidence": 1.0,
            "reason": "Güvenlik veya boş girdi kuralı tetiklendi.",
            "fallback": True,
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
        }

    for clip_id, (cat, kws) in CATALOG.items():
        if any(k in q for k in kws):
            return {
                "clip_id": clip_id,
                "category": cat,
                "confidence": 0.9,
                "reason": f"Anahtar kelime eşleşmesi ({clip_id}).",
                "fallback": False,
                "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            }

    return {
        "clip_id": "FALLBACK_01",
        "category": "fallback",
        "confidence": 0.5,
        "reason": "Katalog eşleşmesi bulunamadı; güvenli fallback.",
        "fallback": True,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
    }


if __name__ == "__main__":
    text = " ".join(sys.argv[1:]) if len(sys.argv) > 1 else ""
    print(json.dumps(route(text), ensure_ascii=False, indent=2))
