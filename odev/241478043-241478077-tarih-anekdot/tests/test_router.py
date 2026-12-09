#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tarih Anekdotları Seçici — TDD Birim Testleri."""

import sys
from pathlib import Path

SUBMISSION_DIR = Path(__file__).resolve().parents[1]
SRC_DIR = SUBMISSION_DIR / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))


def test_out_of_catalog_clip_id_triggers_fallback():
    from router import CATALOG, route

    def hallucinating_llm(query: str, model: str, timeout_sec: float) -> dict:
        return {
            "clip_id": "HAYALI_KLIP_999",
            "confidence": 0.99,
            "reason": "Uydurulmuş ID",
            "prompt_tokens": 50,
            "completion_tokens": 15,
        }

    res = route("Osmanlı tarihindeki ilginç bir olay?", mode="hybrid", llm_client=hallucinating_llm)
    assert res["clip_id"] == CATALOG["fallback_clip_id"]
    assert res["fallback"] is True
    assert res["layer"] == "fallback"
