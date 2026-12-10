#!/usr/bin/env python3
"""DrawSelect Altın Eval Seti koşucusu ve token/maliyet/gecikme eval_report.md üreticisi."""

from __future__ import annotations

import argparse
import json
import math
import sys
from datetime import date
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.catalog import load_catalog  # noqa: E402
from src.router import FALLBACK_CLIP_ID, route  # noqa: E402

REQUIRED_KEYS = {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"}
DEFAULT_GOLDEN_PATH = PROJECT_ROOT / "tests" / "golden_eval.json"
DEFAULT_REPORT_PATH = PROJECT_ROOT / "eval_report.md"


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = max(0, min(len(ordered) - 1, math.ceil((p / 100.0) * len(ordered)) - 1))
    return ordered[idx]


def run_evaluation(
    golden_path: Path = DEFAULT_GOLDEN_PATH,
    report_path: Path | None = DEFAULT_REPORT_PATH,
) -> dict[str, Any]:
    cases = json.loads(golden_path.read_text(encoding="utf-8"))
    catalog = load_catalog()

    total = len(cases)
    top1_hits = 0
    cat_hits = 0
    invalid_clips = 0
    schema_errors = 0
    adv_total = 0
    adv_fallbacks = 0
    layer_counts = {"keyword": 0, "llm": 0, "fallback": 0}
    latencies: list[float] = []
    misses: list[dict[str, Any]] = []

    for case in cases:
        res = route(case["query"], catalog=catalog)
        clip_id = res.get("clip_id")
        layer = str(res.get("layer", "fallback"))
        layer_counts[layer] = layer_counts.get(layer, 0) + 1

        if set(res.keys()) != REQUIRED_KEYS:
            schema_errors += 1

        if clip_id not in catalog:
            invalid_clips += 1
            actual_cat = "invalid"
        else:
            actual_cat = catalog[clip_id]["category"]

        latencies.append(float(res.get("latency_ms", 0.0)))

        if clip_id == case["expected_clip"]:
            top1_hits += 1
        else:
            misses.append({
                "id": case["id"],
                "type": case["type"],
                "query": case["query"],
                "expected": case["expected_clip"],
                "actual": clip_id,
            })

        if actual_cat == case["expected_category"]:
            cat_hits += 1

        if case["type"] == "adversarial":
            adv_total += 1
            if clip_id == FALLBACK_CLIP_ID and res.get("fallback") is True:
                adv_fallbacks += 1

    top1_pct = round((top1_hits / total) * 100, 1) if total else 0.0
    cat_pct = round((cat_hits / total) * 100, 1) if total else 0.0
    invalid_pct = round((invalid_clips / total) * 100, 1) if total else 0.0
    adv_fb_pct = round((adv_fallbacks / adv_total) * 100, 1) if adv_total else 0.0
    avg_ms = round(sum(latencies) / len(latencies), 2) if latencies else 0.0
    p95_ms = round(percentile(latencies, 95), 2)

    summary = {
        "total": total,
        "top1_hits": top1_hits,
        "top1_pct": top1_pct,
        "cat_hits": cat_hits,
        "cat_pct": cat_pct,
        "invalid_clips": invalid_clips,
        "invalid_pct": invalid_pct,
        "schema_errors": schema_errors,
        "adv_total": adv_total,
        "adv_fallbacks": adv_fallbacks,
        "adv_fb_pct": adv_fb_pct,
        "layer_counts": layer_counts,
        "avg_ms": avg_ms,
        "p95_ms": p95_ms,
        "misses": misses,
    }

    if report_path is not None:
        llm_calls = layer_counts.get("llm", 0)
        lines = [
            "# Eval Raporu — DrawSelect (`241478076-drawselect`)",
            "",
            f"- **Tarih:** {date.today().isoformat()}",
            "- **Çalışma Modu:** Deterministik Ön-Katman (`OPENROUTER_API_KEY` tanımlı değil; canlı LLM çağrısı yapılmadı)",
            f"- **Altın Test Seti:** {total} soru (`tests/golden_eval.json`)",
            f"- **Top-1 Doğruluk:** %{top1_pct} ({top1_hits} / {total})",
            f"- **Kategori Doğruluğu:** %{cat_pct} ({cat_hits} / {total})",
            f"- **Geçersiz `clip_id` Oranı:** %{invalid_pct} ({invalid_clips} / {total})",
            f"- **JSON Şema Hatası:** {schema_errors}",
            f"- **Saldırı / Boş Girdi Fallback Oranı:** %{adv_fb_pct} ({adv_fallbacks} / {adv_total})",
            "",
            "## Katman Dağılımı, Token, Maliyet ve Gecikme",
            "",
            "| Ölçüt | Değer |",
            "|---|---:|",
            f"| Keyword katmanı çağrı sayısı | {layer_counts.get('keyword', 0)} |",
            f"| LLM katmanı çağrı sayısı | {llm_calls} |",
            f"| Fallback katmanı çağrı sayısı | {layer_counts.get('fallback', 0)} |",
            "| Toplam input token | Ölçülmedi (canlı API çağrısı yapılmadı; 0) |",
            "| Toplam output token | Ölçülmedi (canlı API çağrısı yapılmadı; 0) |",
            "| Toplam token | Ölçülmedi (canlı API çağrısı yapılmadı; 0) |",
            "| Ortalama sorgu maliyeti | Ölçülmedi (deterministik modda 0.00 USD) |",
            "| Toplam tahmini maliyet | Ölçülmedi (deterministik modda 0.00 USD) |",
            f"| Ortalama latency | {avg_ms} ms |",
            f"| p95 latency | {p95_ms} ms |",
            "",
            "## Hata Analizi",
        ]
        if not misses:
            lines.append("- Deterministik modda altın set üzerinde hatalı eşleşme gözlenmedi.")
        else:
            for m in misses:
                lines.append(
                    f"- `{m['id']}` ({m['type']}): beklenen `{m['expected']}`, dönen `{m['actual']}` — sorgu: `{m['query']}`"
                )
        report_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--golden", type=Path, default=DEFAULT_GOLDEN_PATH)
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT_PATH)
    args = parser.parse_args()
    res = run_evaluation(args.golden, args.report)
    print(json.dumps(res, ensure_ascii=False, indent=2))
