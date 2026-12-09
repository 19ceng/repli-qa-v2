#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tarih Anekdotları Seçici — Karar Motoru (TDD Adım 1: Katalog & Fallback)."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any, Callable

BASE_DIR = Path(__file__).resolve().parents[1]
CATALOG_PATH = BASE_DIR / "catalog.json"


def load_catalog(path: Path = CATALOG_PATH) -> dict[str, Any]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    clips = raw.get("clips", [])
    by_id = {c["clip_id"]: c for c in clips}
    return {
        "domain": raw.get("domain", ""),
        "fallback_clip_id": raw.get("fallback_clip_id", "FALLBACK_TARIH_01"),
        "clips": clips,
        "by_id": by_id,
    }


CATALOG = load_catalog()


def route(
    query: str,
    mode: str | None = None,
    model: str | None = None,
    timeout_sec: float = 4.0,
    llm_client: Callable[[str, str, float], dict[str, Any]] | None = None,
) -> dict[str, Any]:
    t0 = time.perf_counter()
    fb_id = CATALOG["fallback_clip_id"]

    if llm_client is not None and (mode or "hybrid") == "hybrid":
        try:
            res = llm_client(query, model or "gemini-3.5-flash-lite", timeout_sec)
            cand = str(res.get("clip_id", "")).strip()
            if cand in CATALOG["by_id"]:
                return {
                    "clip_id": cand,
                    "confidence": float(res.get("confidence", 0.8)),
                    "reason": str(res.get("reason", "LLM seçimi.")),
                    "fallback": cand == fb_id,
                    "layer": "fallback" if cand == fb_id else "llm",
                    "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
                }
        except Exception:
            pass

    return {
        "clip_id": fb_id,
        "confidence": 0.5,
        "reason": "Katalog dışı clip_id veya eşleşme yok; güvenli fallback döndürüldü.",
        "fallback": True,
        "layer": "fallback",
        "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
    }
