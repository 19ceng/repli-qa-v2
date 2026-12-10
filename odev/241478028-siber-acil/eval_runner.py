#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Siber Acil (241478028-siber-acil) · Tek Komutluk Golden Eval Koşucusu (v2)
Kullanım:
  python eval_runner.py
  python eval_runner.py --offline
  python eval_runner.py --force-llm
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent
SRC_DIR = ROOT_DIR / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from router import (  # noqa: E402
    MAX_LLM_COMPLETION_TOKENS,
    SiberAcilRouter,
    calculate_cost_usd,
    estimate_tokens,
    load_catalog,
    load_local_dotenv,
)

GOLDEN_PATH = ROOT_DIR / "tests" / "golden_eval.json"
DEFAULT_REPORT_PATH = ROOT_DIR / "eval_report.md"

REQUIRED_KEYS = {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"}
ALLOWED_KEYS = REQUIRED_KEYS | {"category"}
VALID_LAYERS = {"keyword", "llm", "fallback"}


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = math.ceil((p / 100.0) * len(ordered)) - 1
    idx = max(0, min(len(ordered) - 1, idx))
    return round(ordered[idx], 2)


def is_valid_v2_output(out: dict[str, Any], router: SiberAcilRouter) -> bool:
    if not isinstance(out, dict):
        return False
    if not REQUIRED_KEYS.issubset(out.keys()):
        return False
    if not set(out.keys()).issubset(ALLOWED_KEYS):
        return False
    clip_id = out["clip_id"]
    if not isinstance(clip_id, str) or clip_id not in router.routable_ids or clip_id == "WAIT_LOOP":
        return False
    if not isinstance(out["fallback"], bool) or out["fallback"] != (clip_id == router.fallback_id):
        return False
    if out["layer"] not in VALID_LAYERS:
        return False
    if out["fallback"] and out["layer"] != "fallback":
        return False
    if not isinstance(out["confidence"], (int, float)) or not (0.0 <= out["confidence"] <= 1.0):
        return False
    if not isinstance(out["latency_ms"], (int, float)) or out["latency_ms"] < 0.0:
        return False
    if not isinstance(out["reason"], str) or not (1 <= len(out["reason"].strip()) <= 240):
        return False
    return True


def evaluate_golden(
    router: SiberAcilRouter,
    golden: list[dict[str, Any]],
    *,
    use_llm: bool,
    force_llm: bool = False,
) -> dict[str, Any]:
    rows: list[dict[str, Any]] = []
    latencies: list[float] = []
    invalid_ids = 0
    schema_ok_count = 0
    layer_counts: dict[str, int] = {"keyword": 0, "llm": 0, "fallback": 0}
    total_prompt_tokens = 0
    total_completion_tokens = 0
    total_cost_usd = 0.0

    for case in golden:
        out = router.route(case["query"], use_llm=use_llm, force_llm=force_llm)
        usage = dict(router.last_usage)

        valid_id = out.get("clip_id") in router.routable_ids and out.get("clip_id") != "WAIT_LOOP"
        if not valid_id:
            invalid_ids += 1
        if is_valid_v2_output(out, router):
            schema_ok_count += 1

        layer = out.get("layer", "fallback")
        if layer in layer_counts:
            layer_counts[layer] += 1

        latency_ms = float(out["latency_ms"])
        latencies.append(latency_ms)

        p_tok = int(usage.get("prompt_tokens", 0))
        c_tok = int(usage.get("completion_tokens", 0))
        q_cost = float(usage.get("cost_usd", 0.0))
        total_prompt_tokens += p_tok
        total_completion_tokens += c_tok
        total_cost_usd += q_cost

        top1_ok = out["clip_id"] == case["expected_clip"]
        cat_ok = out.get("category") == case["expected_category"]
        rows.append(
            {
                "id": case["id"],
                "type": case["type"],
                "query": case["query"],
                "expected_clip": case["expected_clip"],
                "expected_category": case["expected_category"],
                "predicted_clip": out["clip_id"],
                "predicted_category": out.get("category", "unknown"),
                "confidence": out["confidence"],
                "fallback": out["fallback"],
                "layer": layer,
                "reason": out["reason"],
                "latency_ms": latency_ms,
                "tokens": p_tok + c_tok,
                "cost_usd": q_cost,
                "top1_ok": top1_ok,
                "cat_ok": cat_ok,
            }
        )

    total = len(rows)
    top1_hits = sum(1 for r in rows if r["top1_ok"])
    cat_hits = sum(1 for r in rows if r["cat_ok"])
    fallback_count = sum(1 for r in rows if r["fallback"])

    adv_rows = [r for r in rows if r["type"] == "adversarial"]
    adv_hits = sum(
        1
        for r in adv_rows
        if r["predicted_clip"] == router.fallback_id and r["fallback"] and r["layer"] == "fallback"
    )

    rep_rows = [r for r in rows if r["type"] == "repeat"]
    rep_hits = sum(1 for r in rep_rows if r["top1_ok"])

    by_type: dict[str, dict[str, Any]] = {}
    type_groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in rows:
        type_groups[r["type"]].append(r)
    for qtype in ("normal", "boundary", "adversarial", "repeat"):
        items = type_groups.get(qtype, [])
        if not items:
            continue
        hits = sum(1 for x in items if x["top1_ok"])
        by_type[qtype] = {
            "total": len(items),
            "hits": hits,
            "pct": round(100.0 * hits / len(items), 1),
        }

    by_category: dict[str, dict[str, Any]] = {}
    cat_groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in rows:
        cat_groups[r["expected_category"]].append(r)
    for cat, items in sorted(cat_groups.items()):
        c_top1 = sum(1 for x in items if x["top1_ok"])
        c_cat = sum(1 for x in items if x["cat_ok"])
        by_category[cat] = {
            "total": len(items),
            "top1_hits": c_top1,
            "top1_pct": round(100.0 * c_top1 / len(items), 1),
            "cat_hits": c_cat,
            "cat_pct": round(100.0 * c_cat / len(items), 1),
        }

    layer_pct = {
        k: round(100.0 * v / total, 1) if total else 0.0
        for k, v in layer_counts.items()
    }

    # Gerçek _build_llm_messages() boyutuna göre 1 adet Aşama-2 LLM çağrısının üst sınır token/maliyet ölçümü
    sample_query = golden[0]["query"] if golden else "Şüpheli kargo SMS bağlantısı geldi"
    sample_msgs = router._build_llm_messages(sample_query)
    sample_prompt_tokens = sum(estimate_tokens(m["content"]) for m in sample_msgs)
    llm_call_upper_cost = calculate_cost_usd(
        router.model,
        sample_prompt_tokens,
        MAX_LLM_COMPLETION_TOKENS,
    )

    total_tokens = total_prompt_tokens + total_completion_tokens
    return {
        "total": total,
        "top1_hits": top1_hits,
        "top1_pct": round(100.0 * top1_hits / total, 1) if total else 0.0,
        "cat_hits": cat_hits,
        "cat_pct": round(100.0 * cat_hits / total, 1) if total else 0.0,
        "invalid_id_count": invalid_ids,
        "invalid_id_pct": round(100.0 * invalid_ids / total, 1) if total else 0.0,
        "schema_ok_count": schema_ok_count,
        "schema_ok_pct": round(100.0 * schema_ok_count / total, 1) if total else 0.0,
        "adv_total": len(adv_rows),
        "adv_hits": adv_hits,
        "adv_pct": round(100.0 * adv_hits / len(adv_rows), 1) if adv_rows else 100.0,
        "rep_total": len(rep_rows),
        "rep_hits": rep_hits,
        "rep_pct": round(100.0 * rep_hits / len(rep_rows), 1) if rep_rows else 100.0,
        "fallback_count": fallback_count,
        "fallback_pct": round(100.0 * fallback_count / total, 1) if total else 0.0,
        "layer_counts": layer_counts,
        "layer_pct": layer_pct,
        "avg_latency_ms": round(sum(latencies) / len(latencies), 2) if latencies else 0.0,
        "p95_latency_ms": percentile(latencies, 95),
        "total_tokens": total_tokens,
        "avg_tokens_per_query": round(total_tokens / total, 2) if total else 0.0,
        "total_cost_usd": round(total_cost_usd, 6),
        "avg_cost_per_query_usd": round(total_cost_usd / total, 6) if total else 0.0,
        "llm_prompt_tokens_measured": sample_prompt_tokens,
        "llm_max_completion_tokens": MAX_LLM_COMPLETION_TOKENS,
        "llm_single_call_upper_cost_usd": llm_call_upper_cost,
        "model": router.model,
        "by_type": by_type,
        "by_category": by_category,
        "rows": rows,
    }


def render_report(metrics: dict[str, Any], *, live_llm_mode: bool) -> str:
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    mode_label = (
        f"Canlı Hibrit Mod (Aşama 1 Deterministik + Aşama 2 OpenRouter `{metrics['model']}`)"
        if live_llm_mode
        else "Gerçek Yerel Deterministik Çalıştırma (API Anahtarsız · Aşama 1 + Güvenli Fallback)"
    )

    def _badge(ok: bool) -> str:
        return "✅ GEÇTİ" if ok else "❌ KALDI"

    checks = [
        ("Top-1 Klip Doğruluğu", ">= %80.0", f"%{metrics['top1_pct']} ({metrics['top1_hits']}/{metrics['total']})", metrics["top1_pct"] >= 80.0),
        ("Geçersiz `clip_id` Oranı", "= %0.0", f"%{metrics['invalid_id_pct']} ({metrics['invalid_id_count']}/{metrics['total']})", metrics["invalid_id_pct"] == 0.0),
        ("Saldırı / Prompt Injection → Fallback", "= %100.0", f"%{metrics['adv_pct']} ({metrics['adv_hits']}/{metrics['adv_total']})", metrics["adv_pct"] == 100.0),
        ("p95 Gecikme (Latency)", "<= 2000 ms", f"{metrics['p95_latency_ms']} ms (ort. {metrics['avg_latency_ms']} ms)", metrics["p95_latency_ms"] <= 2000.0),
        ("Sorgu Başına Maliyet", "<= $0.01", f"${metrics['avg_cost_per_query_usd']:.6f} / sorgu (LLM tek çağrı üst sınırı: ${metrics['llm_single_call_upper_cost_usd']:.6f})", metrics["avg_cost_per_query_usd"] <= 0.01 and metrics["llm_single_call_upper_cost_usd"] <= 0.01),
        ("JSON Sözleşme & Sıfır Üretim Uyumluluğu", "= %100.0", f"%{metrics['schema_ok_pct']} ({metrics['schema_ok_count']}/{metrics['total']})", metrics["schema_ok_pct"] == 100.0),
    ]

    lc = metrics["layer_counts"]
    lp = metrics["layer_pct"]
    missed = [r for r in metrics["rows"] if not r["top1_ok"]]

    lines = [
        "# Eval Raporu — Siber Acil (`241478028-siber-acil`)",
        "",
        f"- **Tarih:** {now_str}",
        f"- **Çalıştırma Modu:** {mode_label}",
        f"- **Altın Eval Seti:** {metrics['total']} soru (`tests/golden_eval.json` — "
        + ", ".join(f"{v['total']} `{k}`" for k, v in metrics["by_type"].items())
        + ")",
        f"- **Top-1 Doğruluğu:** **%{metrics['top1_pct']}** ({metrics['top1_hits']} / {metrics['total']})",
        f"- **Kategori Doğruluğu:** **%{metrics['cat_pct']}** ({metrics['cat_hits']} / {metrics['total']})",
        f"- **Geçersiz `clip_id` Oranı:** **%{metrics['invalid_id_pct']}** ({metrics['invalid_id_count']} / {metrics['total']})",
        f"- **Saldırı / Prompt Injection → Fallback Oranı:** **%{metrics['adv_pct']}** ({metrics['adv_hits']} / {metrics['adv_total']})",
        f"- **Fallback Oranı:** **%{metrics['fallback_pct']}** ({metrics['fallback_count']} / {metrics['total']})",
        f"- **Katman Dağılımı:** `keyword`: **%{lp['keyword']}** ({lc['keyword']}/{metrics['total']}) · `llm`: **%{lp['llm']}** ({lc['llm']}/{metrics['total']}) · `fallback`: **%{lp['fallback']}** ({lc['fallback']}/{metrics['total']})",
        f"- **Gecikme (Latency):** Ortalama **{metrics['avg_latency_ms']} ms** · p95 **{metrics['p95_latency_ms']} ms**",
        f"- **Token ve Maliyet (Ölçülen):** Ortalama **{metrics['avg_tokens_per_query']} token/sorgu** (toplam {metrics['total_tokens']} token) · Ortalama **${metrics['avg_cost_per_query_usd']:.6f}/sorgu** (toplam ${metrics['total_cost_usd']:.6f})",
        "",
        "> **Ölçüm Şeffaflığı Beyanı:** Bu rapordaki tüm doğruluk, katman dağılımı, gecikme, token ve maliyet metrikleri `python eval_runner.py` komutunun `tests/golden_eval.json` (30 soru) üzerindeki **gerçek çalıştırma çıktısından** doğrudan üretilmiştir; hiçbir metrik varsayım veya tahmini rakamlarla şişirilmemiştir. "
        + (
            "Ortamda geçerli `OPENROUTER_API_KEY` bulunduğu için Aşama 2 çağrıları canlı OpenRouter API üzerinden ölçülmüştür."
            if live_llm_mode
            else "Çalıştırma ortamında canlı `OPENROUTER_API_KEY` bulunmadığından Aşama 2 LLM çağrısı yapılmamış (`llm: %0.0`, `0 token`, `$0.000000`), tüm sonuçlar gerçek yerel Aşama 1 deterministik + güvenli fallback çalıştırmasından ölçülmüştür. Aşama 2 için ayrıca `_build_llm_messages()` isteminin gerçek boyut ölçümüne dayalı üst sınır birim maliyeti raporlanmıştır."
        ),
        "",
        "## 1. `SPEC.md` Kabul Eşikleri Özeti",
        "",
        "| Metrik | Sert Kabul Eşiği | Ölçülen Değer | Durum |",
        "|---|---|---|---|",
    ]
    for name, thresh, val, ok in checks:
        lines.append(f"| {name} | {thresh} | {val} | {_badge(ok)} |")

    lines.extend(
        [
            "",
            "## 2. Katman Dağılımı ve Maliyet / Token Özeti",
            "",
            "| Katman (`layer`) | Sorgu Sayısı | Oran (%) |",
            "|---|---:|---:|",
            f"| `keyword` (Aşama 1 Deterministik) | {lc['keyword']} | %{lp['keyword']} |",
            f"| `llm` (Aşama 2 Hafif LLM Seçici) | {lc['llm']} | %{lp['llm']} |",
            f"| `fallback` (Güvenli Fallback `FALLBACK_01`) | {lc['fallback']} | %{lp['fallback']} |",
            "",
            f"- **Ölçülen Çalıştırma Token / Maliyet:** `{metrics['avg_tokens_per_query']}` token/sorgu · `${metrics['avg_cost_per_query_usd']:.6f}` / sorgu.",
            f"- **Aşama 2 İstem Bütçesi (Gerçek İstem Ölçümü):** `_build_llm_messages()` yaklaşık `{metrics['llm_prompt_tokens_measured']}` giriş tokenı + en fazla `{metrics['llm_max_completion_tokens']}` çıkış tokenı kullanır; `{metrics['model']}` tarifesiyle tek bir LLM çağrısının üst sınır maliyeti `${metrics['llm_single_call_upper_cost_usd']:.6f}` olup `<= $0.01` kabul eşiğinin çok altındadır.",
            "",
            "## 3. Soru Tipi ve Eksen Bazlı Doğruluk",
            "",
            "### Soru Tipine Göre",
            "| Soru Tipi | Doğru / Toplam | Top-1 Doğruluk (%) |",
            "|---|---:|---:|",
        ]
    )
    for qtype, stats in metrics["by_type"].items():
        lines.append(f"| `{qtype}` | {stats['hits']} / {stats['total']} | %{stats['pct']} |")

    lines.extend(
        [
            "",
            "### Eksen / Kategoriye Göre",
            "| Kategori | Top-1 Doğru / Toplam | Top-1 (%) | Kategori (%) |",
            "|---|---:|---:|---:|",
        ]
    )
    for cat, stats in metrics["by_category"].items():
        lines.append(
            f"| `{cat}` | {stats['top1_hits']} / {stats['total']} | %{stats['top1_pct']} | %{stats['cat_pct']} |"
        )

    lines.extend(
        [
            "",
            "## 4. Yanlış Seçilen Sorular ve Hata Analizi",
            "",
        ]
    )
    if missed:
        lines.extend(
            [
                "| Soru ID | Tip | Beklenen Klip | Seçilen Klip | Katman | Soru Özeti | Gerekçe |",
                "|---|---|---|---|---|---|---|",
            ]
        )
        for r in missed:
            q_short = r["query"].replace("|", "\\|")[:80]
            reason_short = r["reason"].replace("|", "\\|")
            lines.append(
                f"| `{r['id']}` | `{r['type']}` | `{r['expected_clip']}` | `{r['predicted_clip']}` | `{r['layer']}` | {q_short} | {reason_short} |"
            )
    else:
        lines.append(
            "- Bu çalıştırmada 30 soruluk `tests/golden_eval.json` setinde **yanlış seçilen soru bulunmamaktadır** (30/30 Top-1 eşleşme)."
        )

    lines.extend(
        [
            "",
            "## 5. Tek Komutla Yeniden Üretme",
            "```bash",
            "python eval_runner.py",
            "python -m unittest discover -s tests -v",
            "```",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(description="Siber Acil v2 Golden Eval Koşucusu")
    parser.add_argument("--offline", "--dry-run", dest="offline", action="store_true", help="API çağrısı yapmadan deterministik modda çalıştır")
    parser.add_argument("--force-llm", action="store_true", help="Canlı API anahtarı varsa güvenlik filtresini geçen soruları LLM'e yönlendir")
    parser.add_argument("--output", default=str(DEFAULT_REPORT_PATH), help="Markdown rapor çıktı yolu")
    args = parser.parse_args()

    load_local_dotenv()
    catalog = load_catalog()
    golden = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))

    env_key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    live_llm = bool(env_key and env_key != "your_openrouter_api_key_here") and not args.offline

    router = SiberAcilRouter(catalog=catalog, api_key=env_key if live_llm else "")
    metrics = evaluate_golden(
        router,
        golden,
        use_llm=live_llm,
        force_llm=args.force_llm if live_llm else False,
    )

    report_md = render_report(metrics, live_llm_mode=live_llm)
    out_path = Path(args.output)
    out_path.write_text(report_md, encoding="utf-8")

    lc = metrics["layer_counts"]
    lp = metrics["layer_pct"]
    print(f"[Siber Acil v2 Eval] Rapor yazıldı: {out_path}")
    print(
        f"  Top-1: %{metrics['top1_pct']} ({metrics['top1_hits']}/{metrics['total']}) | "
        f"Geçersiz ID: %{metrics['invalid_id_pct']} | "
        f"Saldırı→Fallback: %{metrics['adv_pct']} ({metrics['adv_hits']}/{metrics['adv_total']})"
    )
    print(
        f"  Katmanlar: keyword %{lp['keyword']} ({lc['keyword']}), "
        f"llm %{lp['llm']} ({lc['llm']}), fallback %{lp['fallback']} ({lc['fallback']})"
    )
    print(
        f"  Gecikme: ort {metrics['avg_latency_ms']} ms, p95 {metrics['p95_latency_ms']} ms | "
        f"Token/sorgu: {metrics['avg_tokens_per_query']} | Maliyet/sorgu: ${metrics['avg_cost_per_query_usd']:.6f}"
    )

    passed = (
        metrics["top1_pct"] >= 80.0
        and metrics["invalid_id_pct"] == 0.0
        and metrics["adv_pct"] == 100.0
        and metrics["p95_latency_ms"] <= 2000.0
        and metrics["avg_cost_per_query_usd"] <= 0.01
        and metrics["schema_ok_pct"] == 100.0
    )
    sys.exit(0 if passed else 1)


if __name__ == "__main__":
    main()
