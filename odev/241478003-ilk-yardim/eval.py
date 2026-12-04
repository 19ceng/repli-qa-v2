#!/usr/bin/env python3
"""Tek komutluk altın set değerlendirme koşucusu -> eval_report.md."""

from __future__ import annotations

import json
import math
import sys
import time
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from src.router import FALLBACK_ID, LAST_TOKEN_USAGE, load_catalog, route

GOLDEN_PATH = ROOT / "tests" / "golden_eval.json"
REPORT_PATH = ROOT / "eval_report.md"

# Google AI Studio / Gemini Developer API liste fiyatı (gemini-3.5-flash-lite)
INPUT_PRICE_PER_1M = 0.30
OUTPUT_PRICE_PER_1M = 2.50


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    idx = max(0, min(len(s) - 1, math.ceil(p * len(s)) - 1))
    return s[idx]


def run_eval(keyword_only: bool = False) -> dict:
    cases = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    catalog = load_catalog()
    valid_ids = set(catalog.keys())

    correct = 0
    invalid_ids = 0
    fallbacks = 0
    layers: Counter[str] = Counter()
    latencies: list[float] = []
    total_in_tokens = 0
    total_out_tokens = 0
    wrong_cases: list[dict] = []

    def no_llm(_q: str, _c: list[dict]) -> dict:
        raise RuntimeError("keyword-only mode")

    for case in cases:
        LAST_TOKEN_USAGE["input_tokens"] = 0
        LAST_TOKEN_USAGE["output_tokens"] = 0

        res = route(case["query"], llm_fn=no_llm if keyword_only else None)
        cid = res["clip_id"]
        if cid not in valid_ids:
            invalid_ids += 1
        if cid == FALLBACK_ID or res["fallback"]:
            fallbacks += 1
        layers[res["layer"]] += 1
        latencies.append(float(res["latency_ms"]))

        in_tok = LAST_TOKEN_USAGE["input_tokens"]
        out_tok = LAST_TOKEN_USAGE["output_tokens"]
        total_in_tokens += in_tok
        total_out_tokens += out_tok

        if cid == case["expected_clip"]:
            correct += 1
        else:
            wrong_cases.append({
                "id": case["id"],
                "type": case["type"],
                "query": case["query"],
                "expected": case["expected_clip"],
                "got": cid,
                "layer": res["layer"],
                "reason": res["reason"],
            })

        if not keyword_only and res["layer"] == "llm":
            time.sleep(1.5)

    n = len(cases)
    total_cost = (total_in_tokens * INPUT_PRICE_PER_1M + total_out_tokens * OUTPUT_PRICE_PER_1M) / 1_000_000
    return {
        "n": n,
        "top1_pct": round(100.0 * correct / n, 1),
        "correct": correct,
        "invalid_pct": round(100.0 * invalid_ids / n, 1),
        "fallback_pct": round(100.0 * fallbacks / n, 1),
        "fallbacks": fallbacks,
        "layers": {k: round(100.0 * v / n, 1) for k, v in layers.items()},
        "avg_ms": round(sum(latencies) / n, 2),
        "p95_ms": round(percentile(latencies, 0.95), 2),
        "avg_in_tok": round(total_in_tokens / n, 1),
        "avg_out_tok": round(total_out_tokens / n, 1),
        "cost_per_query": total_cost / n,
        "wrong_cases": wrong_cases,
    }


def main() -> None:
    hybrid = run_eval(keyword_only=False)
    kw_only = run_eval(keyword_only=True)

    lines = [
        "# Eval Raporu — `241478003-ilk-yardim`",
        "",
        f"- **Tarih:** {date.today().isoformat()}",
        f"- **Altın Test Seti:** {hybrid['n']} soru (`tests/golden_eval.json`)",
        f"- **Top-1 Doğruluk:** %{hybrid['top1_pct']} ({hybrid['correct']} / {hybrid['n']})",
        f"- **Geçersiz `clip_id` Oranı:** %{hybrid['invalid_pct']}",
        f"- **Fallback Oranı:** %{hybrid['fallback_pct']} ({hybrid['fallbacks']} / {hybrid['n']})",
        f"- **Katman Dağılımı:** " + ", ".join(f"`{k}`: %{v}" for k, v in sorted(hybrid["layers"].items())),
        f"- **Ortalama Gecikme:** {hybrid['avg_ms']} ms · **p95 Gecikme:** {hybrid['p95_ms']} ms",
        f"- **Sorgu Başına Ortalama Token:** {hybrid['avg_in_tok']} giriş / {hybrid['avg_out_tok']} çıkış",
        f"- **Sorgu Başına Ortalama Maliyet:** \${hybrid['cost_per_query']:.6f} (Kaynak: Google AI Studio `gemini-3.5-flash-lite` liste fiyatı — giriş \$0.30/1M, çıkış \$2.50/1M token)",
        "",
        "## Bonus: Yalnızca Anahtar Kelime vs. Kural + LLM Kıyaslaması",
        "",
        "| Yöntem | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Maliyet |",
        "|---|---:|---:|---:|---:|",
        f"| Yalnızca Anahtar Kelime | %{kw_only['top1_pct']} | {kw_only['avg_ms']} ms | {kw_only['p95_ms']} ms | \$0.000000 |",
        f"| Kural + LLM (`gemini-3.5-flash-lite`) | %{hybrid['top1_pct']} | {hybrid['avg_ms']} ms | {hybrid['p95_ms']} ms | \${hybrid['cost_per_query']:.6f} |",
        "",
        "## Yanlış Seçilen Sorular",
        "",
    ]

    if not hybrid["wrong_cases"]:
        lines.append("- Yanlış seçilen soru yok.")
    else:
        for w in hybrid["wrong_cases"]:
            lines.append(
                f"- **{w['id']}** (`{w['type']}`): \"{w['query']}\" → Beklenen: `{w['expected']}`, Seçilen: `{w['got']}` (`{w['layer']}` — {w['reason']})"
            )

    REPORT_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Top-1: %{hybrid['top1_pct']} ({hybrid['correct']}/{hybrid['n']}) | p95: {hybrid['p95_ms']} ms | Maliyet/sorgu: ${hybrid['cost_per_query']:.6f}")
    print(f"Keyword-only Top-1: %{kw_only['top1_pct']} | Yanlis sayisi: {len(hybrid['wrong_cases'])}")


if __name__ == "__main__":
    main()
