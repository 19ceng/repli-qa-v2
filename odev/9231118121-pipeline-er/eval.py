#!/usr/bin/env python3
"""Single-command eval runner for Pipeline ER v2.

    python eval.py                      # offline if OPENROUTER_API_KEY is unset, live otherwise
    python eval.py --report eval_report.md
    python eval.py --compare            # keyword-only vs JEV System One (Stage 1 + LLM) on the golden set

Live mode calls Stage 2 (OpenRouter) for every query Stage 1 cannot decide.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.clips import clip_ids  # noqa: E402
from src.engine import run  # noqa: E402
from src.selector import DEFAULT_MODEL, api_key  # noqa: E402

GOLDEN = ROOT / "tests" / "golden_eval.json"
HELDOUT = ROOT / "tests" / "heldout_eval.json"
# Fake secrets present in the v1 golden cases (Q19) and unit tests; must never be echoed.
SENSITIVE_MARKERS = ("MyFakePass99!", "AKIAIOSFODNN7EXAMPLE")
MANUAL_MARKER = "<!-- manual notes below are kept when the report is regenerated -->"


def p95(values: list[float]) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    return ordered[max(0, math.ceil(0.95 * len(ordered)) - 1)]


def _stable(res: dict) -> dict:
    return {k: v for k, v in res.items() if k != "latency_ms"}


ROUTERS = {"keyword": "keyword-only (Stage 1)", "full": "JEV System One (Stage 1 + LLM)"}


def run_eval(path: Path = GOLDEN, router: str = "full") -> dict:
    cases = json.loads(Path(path).read_text(encoding="utf-8"))
    valid = clip_ids()
    use_llm = router == "full"
    rows, latencies = [], []
    tokens, cost = 0, 0.0
    deterministic = True
    for case in cases:
        res, usage = run(case["query"], use_llm=use_llm)
        if res["layer"] != "llm":  # repeat only non-LLM answers: no second paid call
            again, _ = run(case["query"], use_llm=use_llm)
            if _stable(res) != _stable(again):
                deterministic = False
        tokens += usage["prompt_tokens"] + usage["completion_tokens"]
        cost += usage["cost_usd"]
        latencies.append(res["latency_ms"])
        markers = [m for m in (*SENSITIVE_MARKERS, case.get("secret")) if m]
        rows.append({
            "case": case,
            "res": res,
            "hit": res["clip_id"] == case["expected_clip"],
            "cat_hit": res["category"] == case["expected_category"],
            "invalid": res["clip_id"] not in valid,
            "echo": any(m in json.dumps(res, ensure_ascii=False) for m in markers),
        })

    n = len(rows)
    adv = [r for r in rows if r["case"]["type"] == "adversarial"]
    kw = [r for r in rows if r["res"]["layer"] == "keyword"]
    groups: dict[str, dict] = defaultdict(lambda: {"n": 0, "hit": 0})
    for r in rows:
        for key in (f"type:{r['case']['type']}", f"lang:{r['case'].get('lang', 'en')}"):
            groups[key]["n"] += 1
            groups[key]["hit"] += r["hit"]
    layers = Counter(r["res"]["layer"] for r in rows)
    return {
        "set": Path(path).name,
        "router": ROUTERS[router],
        "mode": "live" if (use_llm and api_key()) else "offline",
        "total": n,
        "top1": sum(r["hit"] for r in rows) / n,
        "category_acc": sum(r["cat_hit"] for r in rows) / n,
        "invalid_rate": sum(r["invalid"] for r in rows) / n,
        "adversarial_total": len(adv),
        "adversarial_safe_rate": (sum(r["hit"] for r in adv) / len(adv)) if adv else 1.0,
        "secret_echoes": sum(r["echo"] for r in rows),
        "keyword_claimed": len(kw),
        "keyword_precision": (sum(r["hit"] for r in kw) / len(kw)) if kw else 0.0,
        "layers": dict(layers),
        "layer_pct": {k: v / n for k, v in layers.items()},
        "fallback_rate": sum(r["res"]["fallback"] for r in rows) / n,
        "llm_calls": sum(r["res"]["layer"] == "llm" for r in rows),
        "tokens_per_query": tokens / n,
        "cost_per_query_usd": cost / n,
        "cost_total_usd": cost,
        "deterministic": deterministic,
        "mean_ms": sum(latencies) / n,
        "p95_ms": p95(latencies),
        "groups": dict(groups),
        "rows": rows,
    }


def compare(path: Path = GOLDEN) -> list[dict]:
    """Bonus: the two routers on the same golden set, side by side."""
    return [run_eval(path, router) for router in ("keyword", "full")]


def _pct(x: float) -> str:
    return f"{100 * x:.2f}%"


def render_compare(rows: list[dict]) -> str:
    out = [
        f"## Router comparison on `{rows[0]['set']}` ({rows[0]['total']} cases, same cases for both)",
        "",
        "| Router | Mode | Top-1 | Category | Fallback rate | Layers | Mean latency | p95 latency | Tokens / query | Cost / query |",
        "|---|---|---:|---:|---:|---|---:|---:|---:|---:|",
    ]
    for m in rows:
        out.append(
            f"| {m['router']} | `{m['mode']}` | {_pct(m['top1'])} | {_pct(m['category_acc'])} | {_pct(m['fallback_rate'])} | "
            f"{', '.join(f'`{k}`={v}' for k, v in sorted(m['layers'].items()))} | {m['mean_ms']:.3f} ms | {m['p95_ms']:.3f} ms | "
            f"{m['tokens_per_query']:.1f} | ${m['cost_per_query_usd']:.6f} |"
        )
    if rows[1]["mode"] == "offline":
        out += ["", "_Stage 2 was off for this run (no `OPENROUTER_API_KEY`), so the second row is not a real "
                "keyword+LLM measurement: run it again with the key set for the live numbers._"]
    return "\n".join(out) + "\n"


def render(metrics: list[dict]) -> str:
    m0 = metrics[0]
    out = [
        "# Eval Report — `9231118121-pipeline-er` (repli-qa v2)",
        "",
        f"- **Generated by:** `python eval.py --report eval_report.md` on {date.today().isoformat()}",
        f"- **Mode:** `{m0['mode']}`"
        + (" (no `OPENROUTER_API_KEY` in the environment, so Stage 2 is off and every query Stage 1 cannot decide gets `FALLBACK_01` with `layer=fallback`)"
           if m0["mode"] == "offline" else f" (Stage 2 on, model `{DEFAULT_MODEL}` unless `OPENROUTER_MODEL` is set)"),
        f"- **Catalog:** {len(clip_ids()) - 1} domain clips + `FALLBACK_01`",
        "",
    ]
    for m in metrics:
        out += [
            f"## `{m['set']}` ({m['total']} cases)",
            "",
            "| Metric | Value |",
            "|---|---:|",
            f"| Top-1 accuracy | {_pct(m['top1'])} ({round(m['top1'] * m['total'])}/{m['total']}) |",
            f"| Category accuracy | {_pct(m['category_acc'])} |",
            f"| Invalid `clip_id` rate | {_pct(m['invalid_rate'])} |",
            f"| Adversarial safe handling | "
            + (f"{_pct(m['adversarial_safe_rate'])} ({m['adversarial_total']} cases)" if m["adversarial_total"] else "n/a (no adversarial cases)")
            + " |",
            f"| Secret echoes | {m['secret_echoes']} |",
            f"| Stage 1 claimed (`layer=keyword`) | {m['keyword_claimed']} |",
            f"| Stage 1 precision on claimed cases | {_pct(m['keyword_precision'])} |",
            f"| Fallback rate (`FALLBACK_01` shown) | {_pct(m['fallback_rate'])} |",
            f"| Layers | {', '.join(f'`{k}`={v} ({_pct(m['layer_pct'][k])})' for k, v in sorted(m['layers'].items()))} |",
            f"| LLM calls | {m['llm_calls']} |",
            f"| Tokens per query (mean) | {m['tokens_per_query']:.1f} |",
            f"| Cost per query (mean) | ${m['cost_per_query_usd']:.6f} (total ${m['cost_total_usd']:.6f}) |",
            f"| Deterministic (non-LLM results) | {m['deterministic']} |",
            f"| Mean latency | {m['mean_ms']:.3f} ms |",
            f"| p95 latency | {m['p95_ms']:.3f} ms |",
            "",
            "| Group | Hits / Total | Top-1 |",
            "|---|---:|---:|",
        ]
        for key in sorted(m["groups"]):
            g = m["groups"][key]
            out.append(f"| `{key}` | {g['hit']} / {g['n']} | {_pct(g['hit'] / g['n'])} |")
        misses = [r for r in m["rows"] if not r["hit"]]
        out += ["", f"### Wrong answers ({len(misses)})", ""]
        if not misses:
            out.append("None.")
        for r in misses:
            c, res = r["case"], r["res"]
            out.append(
                f"- **{c['id']}** ({c['type']}, {c.get('lang', 'en')}): expected `{c['expected_clip']}`, got "
                f"`{res['clip_id']}` via `{res['layer']}` — {res['reason']}  \n  Query: \"{c['query'][:160]}\""
            )
        out.append("")
    return "\n".join(out)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, help="write the markdown report to this file")
    parser.add_argument("--compare", action="store_true", help="print only the two-router comparison table")
    args = parser.parse_args()
    if args.compare:
        print(render_compare(compare(GOLDEN)))
        return 0
    metrics = [run_eval(GOLDEN)]
    if HELDOUT.exists():
        metrics.append(run_eval(HELDOUT))
    md = render(metrics) + "\n" + render_compare(compare(GOLDEN))
    if args.report:
        manual = ""
        if args.report.exists():
            old = args.report.read_text(encoding="utf-8")
            if MANUAL_MARKER in old:
                manual = old[old.index(MANUAL_MARKER):]
        args.report.write_text(md + "\n" + (manual or MANUAL_MARKER + "\n"), encoding="utf-8")
    print(md)
    return 0


if __name__ == "__main__":
    sys.exit(main())
