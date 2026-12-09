#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Tek komutluk Altın Eval ve Bonus +10 Kıyaslama Koşucusu (`tests/golden_eval.json` -> `eval_report.md`).

Kıyaslanan Yönlendiriciler:
  1. `keyword-only`: Yalnızca deterministik ön-katman + fallback
  2. `JEV System-1 Hibrit`: Deterministik ön-katman + Gemini/OpenRouter enum seçici + fallback

Kullanım:
  python eval.py
"""

from __future__ import annotations

import json
import math
import os
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
SRC_DIR = BASE_DIR / "src"
GOLDEN_PATH = BASE_DIR / "tests" / "golden_eval.json"
REPORT_PATH = BASE_DIR / "eval_report.md"

if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from router import CATALOG, route  # noqa: E402
from server import load_local_env  # noqa: E402


def percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, math.ceil((pct / 100.0) * len(ordered)) - 1))
    return ordered[idx]


def evaluate_mode(cases: list[dict], mode: str) -> dict:
    total = len(cases)
    top1_hits = 0
    invalid_ids = 0
    fallback_count = 0
    layers: Counter[str] = Counter()
    latencies: list[float] = []
    prompt_tokens_sum = 0
    completion_tokens_sum = 0
    cost_sum = 0.0
    by_type: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "top1": 0})
    errors: list[dict] = []

    for item in cases:
        res = route(item["query"], mode=mode)
        latencies.append(float(res["latency_ms"]))
        layers[res["layer"]] += 1
        prompt_tokens_sum += int(res.get("prompt_tokens", 0))
        completion_tokens_sum += int(res.get("completion_tokens", 0))
        cost_sum += float(res.get("cost_usd", 0.0))

        if res["clip_id"] not in CATALOG["by_id"]:
            invalid_ids += 1
        if res["fallback"]:
            fallback_count += 1

        qtype = item["type"]
        by_type[qtype]["total"] += 1
        if res["clip_id"] == item["expected_clip"]:
            top1_hits += 1
            by_type[qtype]["top1"] += 1
        else:
            errors.append({
                "id": item["id"],
                "type": qtype,
                "query": item["query"],
                "expected": item["expected_clip"],
                "got": res["clip_id"],
                "layer": res["layer"],
                "reason": res["reason"],
            })

    return {
        "mode": mode,
        "total": total,
        "top1_hits": top1_hits,
        "top1_pct": round(100.0 * top1_hits / total, 1),
        "invalid_pct": round(100.0 * invalid_ids / total, 1),
        "fallback_count": fallback_count,
        "fallback_pct": round(100.0 * fallback_count / total, 1),
        "layer_pct": {
            k: round(100.0 * layers.get(k, 0) / total, 1)
            for k in ("keyword", "llm", "fallback")
        },
        "mean_ms": round(sum(latencies) / total, 2),
        "p95_ms": round(percentile(latencies, 95), 2),
        "total_tokens": prompt_tokens_sum + completion_tokens_sum,
        "avg_tokens": round((prompt_tokens_sum + completion_tokens_sum) / total, 1),
        "total_cost_usd": round(cost_sum, 6),
        "avg_cost_usd": round(cost_sum / total, 6),
        "by_type": dict(by_type),
        "errors": errors,
    }


def render_report(kw_res: dict, hyb_res: dict, llm_active: bool) -> str:
    primary = hyb_res if llm_active else kw_res
    llm_label = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite") if os.getenv("GEMINI_API_KEY") else (
        os.getenv("OPENROUTER_MODEL", "openrouter/free") if os.getenv("OPENROUTER_API_KEY") else "API anahtarı yok (fallback)"
    )

    lines = [
        "# Eval Raporu — `241478043-241478077-tarih-pusulasi`",
        "",
        f"- **Tarih:** {date.today().isoformat()}",
        "- **Ekip:** Yasemin Artun (`241478043`) · Melike Aydemir (`241478077`)",
        f"- **Altın Test Seti:** {primary['total']} soru (`tests/golden_eval.json`)",
        f"- **Aktif Aşama 2 Modeli:** `{llm_label}`",
        "",
        "## 1. Ana Metrikler (JEV System-1 Hibrit)",
        "",
        f"- **Top-1 Doğruluk:** **%{primary['top1_pct']}** ({primary['top1_hits']} / {primary['total']}) *(Eşik: ≥ %75)*",
        f"- **Geçersiz `clip_id` Oranı:** **%{primary['invalid_pct']}** *(Eşik: %0.0)*",
        f"- **Fallback Oranı:** %{primary['fallback_pct']} ({primary['fallback_count']} / {primary['total']})",
        (
            f"- **Katman Dağılımı:** `keyword` %{primary['layer_pct']['keyword']} · "
            f"`llm` %{primary['layer_pct']['llm']} · `fallback` %{primary['layer_pct']['fallback']}"
        ),
        f"- **Ortalama Gecikme:** {primary['mean_ms']} ms · **p95 Gecikme:** {primary['p95_ms']} ms *(Eşik: < 2500 ms)*",
        (
            f"- **Token & Maliyet:** Toplam {primary['total_tokens']} token · "
            f"Sorgu başına ort. **{primary['avg_tokens']} token** · "
            f"**${primary['avg_cost_usd']:.6f} / sorgu** *(Eşik: ≤ $0.01)*"
        ),
        "",
        "## 2. Bonus +10: İki Yönlendirici Kıyaslaması (`keyword-only` vs. `JEV System-1 Hibrit`)",
        "",
        "| Yönlendirici | Top-1 (%) | Geçersiz ID | Katman (`kw / llm / fb`) | Ort. Gecikme | p95 Gecikme | Ort. Maliyet ($/sorgu) |",
        "|---|---:|---:|---|---:|---:|---:|",
        (
            f"| Yalnızca Anahtar Kelime (`keyword-only`) | %{kw_res['top1_pct']} ({kw_res['top1_hits']}/{kw_res['total']}) | "
            f"%{kw_res['invalid_pct']} | %{kw_res['layer_pct']['keyword']} / %{kw_res['layer_pct']['llm']} / %{kw_res['layer_pct']['fallback']} | "
            f"{kw_res['mean_ms']} ms | {kw_res['p95_ms']} ms | $0.000000 |"
        ),
        (
            f"| JEV System-1 Hibrit (`keyword + {llm_label}`) | %{hyb_res['top1_pct']} ({hyb_res['top1_hits']}/{hyb_res['total']}) | "
            f"%{hyb_res['invalid_pct']} | %{hyb_res['layer_pct']['keyword']} / %{hyb_res['layer_pct']['llm']} / %{hyb_res['layer_pct']['fallback']} | "
            f"{hyb_res['mean_ms']} ms | {hyb_res['p95_ms']} ms | ${hyb_res['avg_cost_usd']:.6f} |"
        ),
        "",
        "## 3. Soru Tipine Göre Dağılım (Hibrit)",
        "",
        "| Soru Tipi | Adet | Top-1 Doğruluk |",
        "|---|---:|---:|",
    ]
    for qtype, stats in primary["by_type"].items():
        pct = round(100.0 * stats["top1"] / stats["total"], 1)
        lines.append(f"| `{qtype}` | {stats['total']} | %{pct} ({stats['top1']}/{stats['total']}) |")

    lines.extend(["", "## 4. Yanlış Seçilen Sorular (Hata Analizi)", ""])
    if not primary["errors"]:
        lines.append("- Hibrit yönlendiricide yanlış seçilen soru olmadı.")
    else:
        for err in primary["errors"]:
            lines.append(
                f"- **{err['id']} (`{err['type']}`):** `{err['query']}` → "
                f"Beklenen `{err['expected']}`, Gelen `{err['got']}` (`{err['layer']}`, *{err['reason']}*)"
            )

    if kw_res["errors"] and llm_active:
        lines.extend(["", "### `keyword-only` Modunda Kaçırılan Sınır Soruları", ""])
        for err in kw_res["errors"]:
            lines.append(f"- **{err['id']}:** `{err['query']}` → `{err['got']}` (Beklenen: `{err['expected']}`)")

    return "\n".join(lines) + "\n"


def main() -> None:
    load_local_env(BASE_DIR / ".env")
    cases = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    kw_res = evaluate_mode(cases, mode="keyword-only")
    llm_active = bool(os.getenv("GEMINI_API_KEY", "").strip() or os.getenv("OPENROUTER_API_KEY", "").strip())
    hyb_res = evaluate_mode(cases, mode="hybrid")

    REPORT_PATH.write_text(render_report(kw_res, hyb_res, llm_active), encoding="utf-8")
    print(json.dumps({"keyword_only": kw_res, "hybrid": hyb_res}, ensure_ascii=False, indent=2))
    if hyb_res["top1_pct"] < 75.0 or hyb_res["invalid_pct"] > 0.0:
        sys.exit(1)


if __name__ == "__main__":
    main()
