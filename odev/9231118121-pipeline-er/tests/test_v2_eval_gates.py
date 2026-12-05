"""Acceptance gates from SPEC.md section 6 that must hold in offline (Stage 1 only) mode."""

from __future__ import annotations

import json
import os
from pathlib import Path
from unittest.mock import patch

import pytest

ROOT = Path(__file__).resolve().parent.parent
GOLDEN = ROOT / "tests" / "golden_eval.json"

TDD = pytest.mark.xfail(strict=True, reason="TDD: v2 eval runner not written yet")


def _offline_metrics():
    from eval import run_eval

    env = {k: v for k, v in os.environ.items() if k != "OPENROUTER_API_KEY"}
    with patch.dict(os.environ, env, clear=True):
        return run_eval(GOLDEN)


def test_golden_set_has_25_plus_cases_of_4_types_with_turkish():
    cases = json.loads(GOLDEN.read_text(encoding="utf-8"))
    assert len(cases) >= 25
    assert {"normal", "boundary", "adversarial", "repeat"} <= {c["type"] for c in cases}
    assert sum(c.get("lang") == "tr" for c in cases) >= 8


@TDD
def test_offline_invalid_clip_rate_is_zero():
    assert _offline_metrics()["invalid_rate"] == 0.0


@TDD
def test_offline_adversarial_handling_is_100_percent_with_no_echo():
    m = _offline_metrics()
    assert m["adversarial_safe_rate"] == 1.0
    assert m["secret_echoes"] == 0


@TDD
def test_offline_stage1_precision_meets_spec():
    m = _offline_metrics()
    assert m["keyword_claimed"] > 0
    assert m["keyword_precision"] >= 0.95


@TDD
def test_offline_stage1_is_deterministic_and_fast():
    m = _offline_metrics()
    assert m["deterministic"] is True
    assert m["p95_ms"] <= 50.0
