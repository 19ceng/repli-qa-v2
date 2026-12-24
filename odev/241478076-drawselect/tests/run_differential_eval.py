#!/usr/bin/env python3
"""Yalnızca Keyword Router vs JEV System One Hibrit Router diferansiyel eval koşucusu."""

from __future__ import annotations

import json
import os
import sys
from datetime import date
from pathlib import Path
from typing import Any

TESTS_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = TESTS_DIR.parent
for p in (str(TESTS_DIR), str(PROJECT_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from run_eval import DEFAULT_GOLDEN_PATH, percentile  # noqa: E402
from src.catalog import load_catalog  # noqa: E402
from src.router import route  # noqa: E402

DEFAULT_DIFF_PATH = PROJECT_ROOT / "differential_eval.md"


def run_keyword_only(cases: list[dict[str, Any]], catalog: dict[str, dict[str, Any]]) -> dict[str, Any]:
    hits = 0
    latencies: list[float] = []
    for case in cases:
        res = route(case["query"], llm_client=lambda _q, _c: {"clip_id": "FALLBACK_01"}, catalog=catalog)
        if res.get("clip_id") == case["expected_clip"]:
            hits += 1
        latencies.append(float(res.get("latency_ms", 0.0)))
    total = len(cases)
    return {
        "total": total,
        "top1_hits": hits,
        "top1_pct": round((hits / total) * 100, 1) if total else 0.0,
        "avg_ms": round(sum(latencies) / len(latencies), 2) if latencies else 0.0,
        "p95_ms": round(percentile(latencies, 95), 2),
        "cost_usd": "0.00 USD",
    }


def main() -> None:
    cases = json.loads(DEFAULT_GOLDEN_PATH.read_text(encoding="utf-8"))
    catalog = load_catalog()

    kw_res = run_keyword_only(cases, catalog)
    api_key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    live_flag = os.environ.get("RUN_LIVE_DIFFERENTIAL_EVAL", "false").lower() == "true"
    live_enabled = bool(api_key and api_key != "your_openrouter_api_key_here" and live_flag)

    lines = [
        "# Diferansiyel Eval — DrawSelect (`241478076-drawselect`)",
        "",
        f"- **Tarih:** {date.today().isoformat()}",
        f"- **Veri Seti:** `tests/golden_eval.json` ({kw_res['total']} soru)",
        "",
        "## Karşılaştırma Tablosu (Keyword-Only vs JEV System One Hibrit)",
        "",
        "| Mod | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Maliyet | Durum |",
        "|---|---:|---:|---:|---:|---|",
        f"| Yalnızca Keyword Router (`llm_client` kapalı) | %{kw_res['top1_pct']} ({kw_res['top1_hits']}/{kw_res['total']}) | {kw_res['avg_ms']} ms | {kw_res['p95_ms']} ms | {kw_res['cost_usd']} | Ölçüldü |",
    ]

    if not live_enabled:
        lines.append(
            "| JEV System One Hibrit Router (Keyword + Canlı LLM) | Ölçülmedi | Ölçülmedi | Ölçülmedi | Ölçülmedi | `OPENROUTER_API_KEY` / `RUN_LIVE_DIFFERENTIAL_EVAL=true` yok |"
        )
        lines.extend([
            "",
            "## Not",
            "- Gerçek `OPENROUTER_API_KEY` tanımlı olmadığı için hibrit LLM katmanı canlı API üzerinden çalıştırılmamıştır.",
            "- Varsayımsal veya tahmini LLM Top-1 / token / maliyet değerleri yazılmamıştır.",
        ])
    else:
        hits = 0
        latencies: list[float] = []
        llm_calls = 0
        for case in cases:
            res = route(case["query"], catalog=catalog)
            if res.get("layer") == "llm":
                llm_calls += 1
            if res.get("clip_id") == case["expected_clip"]:
                hits += 1
            latencies.append(float(res.get("latency_ms", 0.0)))
        total = len(cases)
        top1_pct = round((hits / total) * 100, 1) if total else 0.0
        avg_ms = round(sum(latencies) / len(latencies), 2) if latencies else 0.0
        p95_ms = round(percentile(latencies, 95), 2)
        lines.append(
            f"| JEV System One Hibrit Router (Keyword + Canlı LLM) | %{top1_pct} ({hits}/{total}) | {avg_ms} ms | {p95_ms} ms | Sağlayıcı faturası (`llm_calls={llm_calls}`) | Ölçüldü |"
        )

    DEFAULT_DIFF_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {DEFAULT_DIFF_PATH}")


if __name__ == "__main__":
    main()
