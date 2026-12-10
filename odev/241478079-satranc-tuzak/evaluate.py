#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Satranç Sahne — Altın Eval Koşucusu & İki Yönlendirici Karşılaştırması
Tek komut: python evaluate.py
"""

import json
import math
import subprocess
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
GOLDEN_PATH = BASE_DIR / "tests" / "golden_eval.json"
CATALOG_PATH = BASE_DIR / "catalog.json"
REPORT_PATH = BASE_DIR / "eval_report.md"


def run_node_batch(cases: list[dict], deterministic_only: bool) -> dict:
    """Node router'ı tüm sorular üzerinde toplu çalıştırır."""
    router_url = (BASE_DIR / "src" / "router" / "index.js").as_uri()
    llm_url = (BASE_DIR / "src" / "llm" / "index.js").as_uri()
    js_script = f"""
import {{ routeQuery, loadEnvFile }} from {json.dumps(router_url)};
import {{ resolveLlmConfig }} from {json.dumps(llm_url)};
import fs from "node:fs";

loadEnvFile();
const cases = JSON.parse(fs.readFileSync(0, "utf-8"));
const cfg = resolveLlmConfig();
const out = [];
for (const c of cases) {{
  const res = await routeQuery(c.question, {{ deterministicOnly: {str(deterministic_only).lower()} }});
  out.push({{
    id: c.id,
    type: c.type,
    question: c.question,
    expected_clip_id: c.expected_clip_id,
    decision: res.decision,
    usage: res.meta?.usage || {{ prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, cost_usd: 0 }},
  }});
}}
console.log(JSON.stringify({{ llm_configured: Boolean(cfg.provider), provider: cfg.provider, model: cfg.model, results: out }}));
"""
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", js_script],
        input=json.dumps(cases, ensure_ascii=False),
        text=True,
        encoding="utf-8",
        capture_output=True,
        check=True,
    )
    return json.loads(proc.stdout)


def compute_metrics(rows: list[dict], valid_ids: set[str]) -> dict:
    total = len(rows)
    correct = 0
    invalid_ids = 0
    fallback_count = 0
    layers = {"keyword": 0, "llm": 0, "fallback": 0}
    latencies = []
    total_tokens = 0
    total_cost = 0.0
    misclassified = []

    for r in rows:
        d = r["decision"]
        cid = d.get("clip_id")
        if cid not in valid_ids:
            invalid_ids += 1
        if cid == r["expected_clip_id"]:
            correct += 1
        else:
            misclassified.append({
                "id": r["id"],
                "type": r["type"],
                "question": r["question"],
                "expected": r["expected_clip_id"],
                "actual": cid,
                "layer": d.get("layer", "-"),
            })
        if d.get("fallback"):
            fallback_count += 1
        layer = d.get("layer", "fallback")
        layers[layer] = layers.get(layer, 0) + 1
        latencies.append(float(d.get("latency_ms", 0)))
        u = r.get("usage", {})
        total_tokens += int(u.get("total_tokens", 0))
        total_cost += float(u.get("cost_usd", 0.0))

    lat_sorted = sorted(latencies)
    p95_idx = min(total - 1, max(0, math.ceil(0.95 * total) - 1)) if total else 0

    return {
        "total": total,
        "correct": correct,
        "top1_pct": round((correct / total) * 100, 2) if total else 0.0,
        "invalid_pct": round((invalid_ids / total) * 100, 2) if total else 0.0,
        "invalid_count": invalid_ids,
        "fallback_pct": round((fallback_count / total) * 100, 2) if total else 0.0,
        "layer_pct": {k: round((v / total) * 100, 2) if total else 0.0 for k, v in layers.items()},
        "avg_latency_ms": round(sum(latencies) / total, 2) if total else 0.0,
        "p95_latency_ms": round(lat_sorted[p95_idx], 2) if lat_sorted else 0.0,
        "avg_tokens": round(total_tokens / total, 2) if total else 0.0,
        "avg_cost_usd": round(total_cost / total, 6) if total else 0.0,
        "misclassified": misclassified,
    }


def main():
    cases = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    valid_ids = {c["clip_id"] for c in catalog["clips"]}

    kw_run = run_node_batch(cases, deterministic_only=True)
    hyb_run = run_node_batch(cases, deterministic_only=False)

    kw_m = compute_metrics(kw_run["results"], valid_ids)
    hyb_m = compute_metrics(hyb_run["results"], valid_ids)

    llm_note = (
        f"Aktif (`{hyb_run['provider']}` / `{hyb_run['model']}`)"
        if hyb_run["llm_configured"]
        else "Anahtar tanımlı değil — Hibrit yönlendirici güvenli deterministik + fallback modunda ölçüldü"
    )

    lines = [
        "# `eval_report.md` — Satranç Sahne Değerlendirme Raporu",
        "",
        f"- **Altın Set:** `tests/golden_eval.json` (**{hyb_m['total']}** soru: 13 normal, 6 boundary, 6 adversarial, 3 repeat)",
        f"- **Katalog Boyutu:** {len(catalog['clips'])} klip (24 satranç klibi + 1 güvenli fallback)",
        f"- **Aşama 2 LLM Durumu:** {llm_note}",
        "",
        "## 1. Ana Metrikler (JEV System One Hibrit Yönlendirici)",
        "",
        "| Metrik | Ölçüm | Kabul Eşiği | Durum |",
        "|---|---:|---:|:---:|",
        f"| Top-1 Doğruluk | **%{hyb_m['top1_pct']}** ({hyb_m['correct']}/{hyb_m['total']}) | >= %75 | {'✅' if hyb_m['top1_pct'] >= 75 else '❌'} |",
        f"| Geçersiz `clip_id` Oranı | **%{hyb_m['invalid_pct']}** ({hyb_m['invalid_count']}) | = %0 | {'✅' if hyb_m['invalid_count'] == 0 else '❌'} |",
        f"| Fallback Oranı | **%{hyb_m['fallback_pct']}** | — | ℹ️ |",
        f"| Katman Dağılımı (`keyword` / `llm` / `fallback`) | %{hyb_m['layer_pct']['keyword']} / %{hyb_m['layer_pct']['llm']} / %{hyb_m['layer_pct']['fallback']} | — | ℹ️ |",
        f"| Ortalama Gecikme | **{hyb_m['avg_latency_ms']} ms** | — | ✅ |",
        f"| p95 Gecikme | **{hyb_m['p95_latency_ms']} ms** | < 2500 ms | {'✅' if hyb_m['p95_latency_ms'] < 2500 else '❌'} |",
        f"| Sorgu Başına Ortalama Token | **{hyb_m['avg_tokens']}** | — | ℹ️ |",
        f"| Sorgu Başına Ortalama Maliyet | **${hyb_m['avg_cost_usd']:.6f}** | <= $0.01 | {'✅' if hyb_m['avg_cost_usd'] <= 0.01 else '❌'} |",
        "",
        "## 2. Bonus Karşılaştırma Tablosu (Aynı Altın Set Üzerinde İki Yönlendirici)",
        "",
        "| Yönlendirici | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Token | Sorgu Başına Maliyet |",
        "|---|---:|---:|---:|---:|---:|",
        f"| Yalnızca Anahtar Kelime (`keyword-only`) | %{kw_m['top1_pct']} ({kw_m['correct']}/{kw_m['total']}) | {kw_m['avg_latency_ms']} ms | {kw_m['p95_latency_ms']} ms | {kw_m['avg_tokens']} | ${kw_m['avg_cost_usd']:.6f} |",
        f"| JEV System One (Ön-katman + LLM Seçici) | %{hyb_m['top1_pct']} ({hyb_m['correct']}/{hyb_m['total']}) | {hyb_m['avg_latency_ms']} ms | {hyb_m['p95_latency_ms']} ms | {hyb_m['avg_tokens']} | ${hyb_m['avg_cost_usd']:.6f} |",
        "",
        "## 3. Yanlış Seçilen Sorular",
        "",
    ]

    if not hyb_m["misclassified"]:
        lines.append("Tüm sorular beklenen `clip_id` ile eşleşti (0 hata).")
    else:
        lines.append("| ID | Tip | Soru | Beklenen | Seçilen | Katman |")
        lines.append("|---|---|---|---|---|---|")
        for m in hyb_m["misclassified"]:
            lines.append(f"| {m['id']} | {m['type']} | {m['question']} | `{m['expected']}` | `{m['actual']}` | `{m['layer']}` |")

    lines.append("")
    REPORT_PATH.write_text("\n".join(lines), encoding="utf-8")
    print(f"eval_report.md generated -> Top-1: %{hyb_m['top1_pct']} ({hyb_m['correct']}/{hyb_m['total']}), p95: {hyb_m['p95_latency_ms']} ms")
    sys.exit(0 if (hyb_m["top1_pct"] >= 75 and hyb_m["invalid_count"] == 0) else 1)


if __name__ == "__main__":
    main()
