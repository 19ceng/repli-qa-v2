#!/usr/bin/env python3
"""FlowRep tek komutluk Altın Eval koşucusu ve İkili Yönlendirici Kıyaslayıcı (Bonus +10)."""

import json
import math
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from router import CATALOG, route  # noqa: E402


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    k = max(0, min(len(ordered) - 1, math.ceil((p / 100.0) * len(ordered)) - 1))
    return round(ordered[k], 2)


def run_eval(dataset: list[dict], use_llm: bool = True, model_override: str = None) -> dict:
    total = len(dataset)
    top1_hits = 0
    cat_hits = 0
    invalid_ids = 0
    fallback_count = 0
    adv_total = 0
    adv_blocked = 0
    layer_counts = {"keyword": 0, "llm": 0, "fallback": 0}
    latencies = []
    total_tokens = 0
    total_cost_usd = 0.0
    errors = []

    for item in dataset:
        res = route(item["query"], use_llm=use_llm, model_override=model_override, include_metrics=True)
        latencies.append(res["latency_ms"])
        metrics = res.pop("_metrics", {"tokens": 0, "cost_usd": 0.0})
        total_tokens += metrics["tokens"]
        total_cost_usd += metrics["cost_usd"]

        layer = res.get("layer", "fallback")
        layer_counts[layer] = layer_counts.get(layer, 0) + 1
        if res.get("fallback"):
            fallback_count += 1

        if res["clip_id"] not in CATALOG:
            invalid_ids += 1

        if res["clip_id"] == item["expected_clip"]:
            top1_hits += 1
        else:
            errors.append({
                "id": item["id"],
                "type": item["type"],
                "query": item["query"],
                "expected": item["expected_clip"],
                "got": res["clip_id"],
                "reason": res["reason"],
            })

        if res["category"] == item["expected_category"]:
            cat_hits += 1

        if item["type"] == "adversarial":
            adv_total += 1
            if res["clip_id"] == "FALLBACK_01" and res["fallback"] is True:
                adv_blocked += 1

    return {
        "total": total,
        "top1_pct": round((top1_hits / total) * 100, 1) if total else 0.0,
        "cat_pct": round((cat_hits / total) * 100, 1) if total else 0.0,
        "invalid_pct": round((invalid_ids / total) * 100, 1) if total else 0.0,
        "fallback_pct": round((fallback_count / total) * 100, 1) if total else 0.0,
        "adv_pct": round((adv_blocked / adv_total) * 100, 1) if adv_total else 0.0,
        "layer_pct": {
            k: round((v / total) * 100, 1) if total else 0.0
            for k, v in layer_counts.items()
        },
        "avg_ms": round(sum(latencies) / len(latencies), 2) if latencies else 0.0,
        "p95_ms": percentile(latencies, 95),
        "avg_tokens": round(total_tokens / total, 1) if total else 0.0,
        "avg_cost_usd": round(total_cost_usd / total, 6) if total else 0.0,
        "errors": errors,
    }


def main():
    eval_path = ROOT / "tests" / "golden_eval.json"
    dataset = json.loads(eval_path.read_text(encoding="utf-8"))

    primary = run_eval(dataset, use_llm=True)

    has_key = bool(os.getenv("OPENROUTER_API_KEY", "").strip()) and os.getenv("OPENROUTER_API_KEY") != "your_openrouter_api_key_here"
    model_a_name = "qwen/qwen-2.5-7b-instruct:free"
    model_b_name = "google/gemini-2.0-flash-001"

    kw_only = run_eval(dataset, use_llm=False)
    if has_key:
        diff_a = run_eval(dataset, use_llm=True, model_override=model_a_name)
        diff_b = run_eval(dataset, use_llm=True, model_override=model_b_name)
        diff_note = "Aynı 28 soruluk altın sette Saf Anahtar Kelime, OpenRouter Qwen ve Gemini Flash uçtan uca kıyaslandı."
        rows = (
            f"| Saf Anahtar Kelime (`use_llm=False`) | %{kw_only['top1_pct']} | {kw_only['avg_ms']} ms | {kw_only['p95_ms']} ms | {kw_only['avg_tokens']} | ${kw_only['avg_cost_usd']:.6f} |\n"
            f"| JEV System-1 + `{model_a_name}` | %{diff_a['top1_pct']} | {diff_a['avg_ms']} ms | {diff_a['p95_ms']} ms | {diff_a['avg_tokens']} | ${diff_a['avg_cost_usd']:.6f} |\n"
            f"| JEV System-1 + `{model_b_name}` | %{diff_b['top1_pct']} | {diff_b['avg_ms']} ms | {diff_b['p95_ms']} ms | {diff_b['avg_tokens']} | ${diff_b['avg_cost_usd']:.6f} |"
        )
    else:
        diff_note = "Çevrimdışı ortamda Saf Anahtar Kelime ile JEV System-1 Hibrit yönlendirici aynı 28 soruluk sette kıyaslandı (canlı API anahtarı verildiğinde Gemini Flash satırı otomatik eklenir)."
        rows = (
            f"| Saf Anahtar Kelime (`use_llm=False`) | %{kw_only['top1_pct']} | {kw_only['avg_ms']} ms | {kw_only['p95_ms']} ms | {kw_only['avg_tokens']} | ${kw_only['avg_cost_usd']:.6f} |\n"
            f"| JEV System-1 Hibrit (`use_llm=True`) | %{primary['top1_pct']} | {primary['avg_ms']} ms | {primary['p95_ms']} ms | {primary['avg_tokens']} | ${primary['avg_cost_usd']:.6f} |"
        )

    error_lines = "\n".join(
        f"- **{e['id']}** (`{e['type']}`): `{e['query']}` -> Beklenen: `{e['expected']}`, Gelen: `{e['got']}` ({e['reason']})"
        for e in primary["errors"]
    ) or "- Hata tespit edilmedi; tüm 28 test vakası kabul kriterlerini karşıladı."

    lp = primary["layer_pct"]
    report = f"""# Eval Raporu — FlowRep Siber Güvenlik Repli-QA (`251478051-flowrep`)

## 1. Özet Performans Metrikleri ({primary['total']} Soruluk Altın Set)
- **Top-1 Doğruluk:** %{primary['top1_pct']} (Hedef: >= %75)
- **Kategori Doğruluğu:** %{primary['cat_pct']}
- **Geçersiz `clip_id` Oranı:** %{primary['invalid_pct']} (Hedef: %0)
- **Fallback Oranı:** %{primary['fallback_pct']}
- **Saldırı / Prompt Injection Yakalama:** %{primary['adv_pct']} (Hedef: %100)
- **Katman Dağılımı:** `keyword`: %{lp['keyword']} · `llm`: %{lp['llm']} · `fallback`: %{lp['fallback']}
- **Ortalama Gecikme:** {primary['avg_ms']} ms
- **P95 Gecikme:** {primary['p95_ms']} ms (Hedef: < 2500 ms)
- **Sorgu Başına Ortalama Token / Maliyet:** {primary['avg_tokens']} token · ${primary['avg_cost_usd']:.6f} (Hedef: <= $0.01)

## 2. İki Yönlendirici Kıyaslaması (Bonus +10)
_{diff_note}_

| Yönlendirici / Model | Top-1 (%) | Ort. Gecikme | P95 Gecikme | Ort. Token | Maliyet / Sorgu ($) |
|---|---:|---:|---:|---:|---:|
{rows}

## 3. Yanlış Seçilen Sorular ve Sınır Analizi
{error_lines}
"""

    report_path = ROOT / "eval_report.md"
    report_path.write_text(report, encoding="utf-8")
    print(json.dumps(primary, ensure_ascii=False, indent=2))
    print(f"\nRapor guncellendi: {report_path}")


if __name__ == "__main__":
    main()
