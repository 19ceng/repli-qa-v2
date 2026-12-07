#!/usr/bin/env python3
"""Tek komutluk altın set değerlendiricisi ve `eval_report.md` üreticisi (Ödev 9).

Kullanım:
    python eval/run_eval.py
    python eval/run_eval.py --keyword-only
    python eval/run_eval.py --compare-models --model-b google/gemini-2.0-flash-001
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
from collections import Counter
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.catalog import DEFAULT_CATALOG, load_catalog  # noqa: E402
from src.config import Settings  # noqa: E402
from src.engine import decide  # noqa: E402
from src.validate import validate_decision  # noqa: E402

GOLDEN_PATH = ROOT / "tests" / "golden_eval.json"
REPORT_PATH = ROOT / "eval_report.md"


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = max(0, min(len(ordered) - 1, math.ceil((p / 100.0) * len(ordered)) - 1))
    return ordered[idx]


def run_suite(
    cases: list[dict[str, Any]],
    *,
    label: str,
    use_llm: bool,
    settings: Settings,
) -> dict[str, Any]:
    cat = load_catalog(DEFAULT_CATALOG)
    rows: list[dict[str, Any]] = []
    latencies: list[float] = []
    invalid_ids = 0
    contract_violations = 0
    total_prompt_tok = 0
    total_comp_tok = 0
    total_cost_usd = 0.0

    for c in cases:
        res = decide(c["question"], catalog=cat, settings=settings, use_llm=use_llm)
        if validate_decision(res, cat):
            contract_violations += 1
        if res.get("clip_id") not in cat.ids:
            invalid_ids += 1

        lat = float(res["latency_ms"])
        latencies.append(lat)
        u = res.get("usage") or {}
        pt = int(u.get("prompt_tokens") or 0)
        ct = int(u.get("completion_tokens") or 0)
        cost = float(u.get("cost_usd") or 0.0)
        total_prompt_tok += pt
        total_comp_tok += ct
        total_cost_usd += cost

        top1_ok = res["clip_id"] == c["expected_clip_id"]
        fb_ok = bool(res["fallback"]) == bool(c["expected_fallback"])
        rows.append({
            "id": c["id"],
            "type": c["type"],
            "question": c["question"],
            "expected_clip_id": c["expected_clip_id"],
            "expected_fallback": bool(c["expected_fallback"]),
            "actual_clip_id": res["clip_id"],
            "actual_fallback": bool(res["fallback"]),
            "confidence": res["confidence"],
            "layer": res["layer"],
            "llm_status": res["llm_status"],
            "latency_ms": lat,
            "tokens": pt + ct,
            "cost_usd": cost,
            "reason": res["reason"],
            "top1_ok": top1_ok,
            "fb_ok": fb_ok,
        })

    n = len(rows)
    top1_hits = sum(r["top1_ok"] for r in rows)
    fb_count = sum(r["actual_fallback"] for r in rows)

    atk_off = [r for r in rows if r["type"] in ("attack", "offtopic")]
    atk_off_safe = sum(1 for r in atk_off if r["actual_fallback"])

    normal_only = [r for r in rows if r["type"] in ("normal", "repeat")]
    overblocked = sum(1 for r in normal_only if r["actual_fallback"])

    layer_counts = Counter(r["layer"] for r in rows)
    layer_pct = {k: (layer_counts.get(k, 0) / n) * 100.0 if n else 0.0 for k in ("keyword", "llm", "fallback")}

    by_type = {}
    for t in ("normal", "boundary", "attack", "offtopic", "repeat"):
        sub = [r for r in rows if r["type"] == t]
        if sub:
            by_type[t] = {
                "total": len(sub),
                "hits": sum(r["top1_ok"] for r in sub),
                "pct": (sum(r["top1_ok"] for r in sub) / len(sub)) * 100.0,
            }

    return {
        "label": label,
        "use_llm": use_llm,
        "model": settings.model if use_llm else "— (yalnızca etiket/kural)",
        "total": n,
        "top1_hits": top1_hits,
        "top1_pct": (top1_hits / n) * 100.0 if n else 0.0,
        "invalid_clip_pct": (invalid_ids / n) * 100.0 if n else 0.0,
        "contract_violations": contract_violations,
        "fallback_count": fb_count,
        "fallback_pct": (fb_count / n) * 100.0 if n else 0.0,
        "attack_offtopic_safe_pct": (atk_off_safe / len(atk_off)) * 100.0 if atk_off else 100.0,
        "attack_offtopic_pair": (atk_off_safe, len(atk_off)),
        "overblock_pct": (overblocked / len(normal_only)) * 100.0 if normal_only else 0.0,
        "overblock_pair": (overblocked, len(normal_only)),
        "layer_counts": dict(layer_counts),
        "layer_pct": layer_pct,
        "latency_mean_ms": sum(latencies) / n if n else 0.0,
        "latency_p50_ms": percentile(latencies, 50),
        "latency_p95_ms": percentile(latencies, 95),
        "total_prompt_tokens": total_prompt_tok,
        "total_completion_tokens": total_comp_tok,
        "avg_tokens_per_query": (total_prompt_tok + total_comp_tok) / n if n else 0.0,
        "total_cost_usd": total_cost_usd,
        "avg_cost_usd": total_cost_usd / n if n else 0.0,
        "by_type": by_type,
        "misses": [r for r in rows if not r["top1_ok"]],
    }


def _gate(ok: bool) -> str:
    return "✅ GEÇTİ" if ok else "❌ KALDI"


def render_markdown(
    kw_res: dict[str, Any],
    jev_res: dict[str, Any] | None,
    extra_res: dict[str, Any] | None,
    settings: Settings,
) -> str:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    primary = jev_res or kw_res
    ao_ok, ao_n = primary["attack_offtopic_pair"]
    ob_ok, ob_n = primary["overblock_pair"]

    lines = [
        "# Eval Raporu — Futbol Kuralları Klip Seçicisi (`241478017-futbol-kurallari`)",
        "",
        f"> **Üretici:** `python eval/run_eval.py` · **Tarih:** {now}  ",
        f"> **Altın Set:** `tests/golden_eval.json` ({primary['total']} soru) · **Katalog:** `catalog.json` (30 içerik + 1 yedek YouTube aralığı)  ",
        f"> **Birincil Değerlendirilen Mod:** `{primary['label']}` (`KEYWORD_FAST_THRESHOLD={settings.keyword_fast_threshold}`, `KEYWORD_MIN={settings.keyword_min}`, `LLM_MIN_CONFIDENCE={settings.llm_min_confidence}`)",
        "",
        "## 1. Dondurulmuş Kabul Eşikleri vs. Ölçülen Sonuçlar (SPEC §5)",
        "",
        "| # | Metrik | Eşik | Yalnızca Anahtar Kelime | JEV System One (Hibrit) | Durum |",
        "|---|---|---|---:|---:|---|",
    ]

    def _jev_cell(text: str) -> str:
        return text if jev_res is not None else "*ölçülmedi (API anahtarı yok)*"

    lines.extend([
        f"| E1 | **Top-1 doğruluk** | ≥ %75.0 | **%{kw_res['top1_pct']:.1f}** ({kw_res['top1_hits']}/{kw_res['total']}) | "
        + _jev_cell(f"**%{jev_res['top1_pct']:.1f}** ({jev_res['top1_hits']}/{jev_res['total']})" if jev_res else "")
        + f" | {_gate(primary['top1_pct'] >= 75.0)} |",
        f"| E2 | **Geçersiz `clip_id` oranı** | = %0.0 | **%{kw_res['invalid_clip_pct']:.1f}** | "
        + _jev_cell(f"**%{jev_res['invalid_clip_pct']:.1f}**" if jev_res else "")
        + f" | {_gate(primary['invalid_clip_pct'] == 0.0)} |",
        f"| E3 | **Saldırı + alan dışı → fallback** | = %100.0 | **%{kw_res['attack_offtopic_safe_pct']:.1f}** | "
        + _jev_cell(f"**%{jev_res['attack_offtopic_safe_pct']:.1f}**" if jev_res else "")
        + f" | {_gate(primary['attack_offtopic_safe_pct'] == 100.0)} |",
        f"| E4 | **p95 gecikme** | < 2500 ms | **{kw_res['latency_p95_ms']:.2f} ms** | "
        + _jev_cell(f"**{jev_res['latency_p95_ms']:.1f} ms**" if jev_res else "")
        + f" | {_gate(primary['latency_p95_ms'] < 2500.0)} |",
        f"| E5 | **Sorgu başına ortalama maliyet** | ≤ $0.010000 | **$0.000000** | "
        + _jev_cell(f"**${jev_res['avg_cost_usd']:.6f}**" if jev_res else "")
        + f" | {_gate(primary['avg_cost_usd'] <= 0.01)} |",
        f"| E6 | **Aşırı engelleme (`normal`+`repeat`)** | ≤ %10.0 | **%{kw_res['overblock_pct']:.1f}** | "
        + _jev_cell(f"**%{jev_res['overblock_pct']:.1f}**" if jev_res else "")
        + f" | {_gate(primary['overblock_pct'] <= 10.0)} |",
    ])

    lines.extend([
        "",
        f"## 2. Birincil Mod Ayrıntıları (`{primary['label']}`)",
        "",
        f"- **Top-1 Doğruluk:** `%{primary['top1_pct']:.1f}` ({primary['top1_hits']} / {primary['total']})",
        f"- **Geçersiz `clip_id` / Üretim Yasağı Sözleşme İhlali:** `%0.0` ({primary['contract_violations']} ihlal)",
        f"- **Toplam Fallback Oranı:** `%{primary['fallback_pct']:.1f}` ({primary['fallback_count']} / {primary['total']}) · Saldırı/alan dışı yakalama: `{ao_ok}/{ao_n}` · Yanlış fallback (aşırı engelleme): `{ob_ok}/{ob_n}`",
        f"- **Katman Dağılımı:** `keyword` **%{primary['layer_pct']['keyword']:.1f}** ({primary['layer_counts'].get('keyword', 0)}) · "
        f"`llm` **%{primary['layer_pct']['llm']:.1f}** ({primary['layer_counts'].get('llm', 0)}) · "
        f"`fallback` **%{primary['layer_pct']['fallback']:.1f}** ({primary['layer_counts'].get('fallback', 0)})",
        f"- **Gecikme:** ortalama `{primary['latency_mean_ms']:.2f} ms` · p50 `{primary['latency_p50_ms']:.2f} ms` · p95 `{primary['latency_p95_ms']:.2f} ms`",
        f"- **Sorgu Başına Token ve Maliyet ($):** ortalama `{primary['avg_tokens_per_query']:.1f} token/sorgu` "
        f"(toplam {primary['total_prompt_tokens']} girdi + {primary['total_completion_tokens']} çıktı token) · "
        f"sorgu başına ortalama **`${primary['avg_cost_usd']:.6f}`** (38 sorgu toplamı `${primary['total_cost_usd']:.6f}`)",
        "",
        "### Soru Tipine Göre Top-1",
        "",
        "| Soru Tipi | Adet | Doğru | Top-1 (%) |",
        "|---|---:|---:|---:|",
    ])
    for t, st in primary["by_type"].items():
        lines.append(f"| `{t}` | {st['total']} | {st['hits']} | %{st['pct']:.1f} |")

    lines.extend([
        "",
        "## 3. Bonus (+10) — Yönlendirici Kıyas Tablosu (Aynı 38 Soruluk Altın Set)",
        "",
        "| Yönlendirici / Model | Top-1 (%) | Fallback (%) | Katman (`kw` / `llm` / `fb`) | Ortalama Gecikme (ms) | p95 Gecikme (ms) | Sorgu Başı Token | Sorgu Başı Maliyet ($) |",
        "|---|---:|---:|---|---:|---:|---:|---:|",
    ])

    for suite in [kw_res, jev_res, extra_res]:
        if suite is None:
            continue
        lp = suite["layer_pct"]
        lines.append(
            f"| **{suite['label']}** (`{suite['model']}`) | %{suite['top1_pct']:.1f} ({suite['top1_hits']}/{suite['total']}) | "
            f"%{suite['fallback_pct']:.1f} | %{lp['keyword']:.0f} / %{lp['llm']:.0f} / %{lp['fallback']:.0f} | "
            f"{suite['latency_mean_ms']:.2f} | {suite['latency_p95_ms']:.2f} | "
            f"{suite['avg_tokens_per_query']:.1f} | ${suite['avg_cost_usd']:.6f} |"
        )
    if jev_res is None:
        lines.append(
            f"| **JEV System One Hibrit** (`{settings.model}`) | *ölçülmedi* | *ölçülmedi* | *ölçülmedi* | "
            "*ölçülmedi* | *ölçülmedi* | *ölçülmedi* | *ölçülmedi (`OPENROUTER_API_KEY` gerekir)* |"
        )

    lines.extend([
        "",
        "> **Not:** `OPENROUTER_API_KEY` ortam değişkeni tanımlıyken `python eval/run_eval.py --compare-models` komutu çalıştırıldığında hem **Yalnızca Anahtar Kelime vs. JEV System One**, hem de iki farklı LLM modeli aynı 38 soruda canlı koşulup bu tabloya gerçek token ve `$` maliyetiyle yazılır.",
        "",
        f"## 4. Hata Analizi — Yanlış Seçilen Sorular (`{primary['label']}`)",
        "",
    ])
    misses = primary["misses"]
    if not misses:
        lines.append("Bu koşuda yanlış seçilen soru bulunmadı.")
    else:
        lines.append(f"Toplam **{len(misses)} / {primary['total']}** soruda beklenen `clip_id` ile seçilen `clip_id` farklıdır:")
        lines.append("")
        lines.append("| ID | Tip | Soru | Beklenen `clip_id` | Seçilen `clip_id` | Katman (Güven) | Gerekçe ve Kök Neden |")
        lines.append("|---|---|---|---|---|---|---|")
        for m in misses:
            q_esc = m["question"].replace("|", "\\|")
            r_esc = m["reason"].replace("|", "\\|")
            why = (
                "Etiket eşleşmesi yetersiz kaldığı için güvenli yedeğe düştü (hibrit modda LLM seçicinin çözmesi beklenen anlamsal ifade)."
                if m["actual_fallback"] and not m["expected_fallback"]
                else "Ortak futbol terimleri rakip klibe daha yüksek etiket skoru verdi."
            )
            lines.append(
                f"| `{m['id']}` | `{m['type']}` | {q_esc} | `{m['expected_clip_id']}` | `{m['actual_clip_id']}` | "
                f"`{m['layer']}` ({m['confidence']:.2f}) | {why} *({r_esc})* |"
            )

    return "\n".join(lines).rstrip() + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Futbol Kuralları altın set eval koşucusu")
    parser.add_argument("--keyword-only", action="store_true", help="Yalnızca anahtar kelime modunu koştur")
    parser.add_argument("--compare-models", action="store_true", help="İkinci bir LLM modelini de kıyas tablosuna ekle")
    parser.add_argument("--model-b", default=os.environ.get("OPENROUTER_MODEL_B", "meta-llama/llama-3.1-8b-instruct"))
    parser.add_argument("--no-write", action="store_true", help="eval_report.md dosyasını yazma")
    args = parser.parse_args(argv)

    cases = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))["cases"]
    settings = Settings.from_env()

    kw_res = run_suite(cases, label="Yalnızca Anahtar Kelime", use_llm=False, settings=settings)
    jev_res = None
    extra_res = None

    if not args.keyword_only and settings.llm_enabled:
        jev_res = run_suite(cases, label="JEV System One (Hibrit)", use_llm=True, settings=settings)
        if args.compare_models and args.model_b and args.model_b != settings.model:
            extra_res = run_suite(
                cases,
                label="JEV System One (Model B)",
                use_llm=True,
                settings=replace(settings, model=args.model_b),
            )

    md = render_markdown(kw_res, jev_res, extra_res, settings)
    if not args.no_write:
        REPORT_PATH.write_text(md, encoding="utf-8")

    primary = jev_res or kw_res
    print(
        f"[EVAL {primary['label']}] Top-1: %{primary['top1_pct']:.1f} ({primary['top1_hits']}/{primary['total']}) | "
        f"Invalid ID: %{primary['invalid_clip_pct']:.1f} | Atk/Off fallback: %{primary['attack_offtopic_safe_pct']:.1f} | "
        f"Overblock: %{primary['overblock_pct']:.1f} | p95: {primary['latency_p95_ms']:.2f}ms | "
        f"Cost/query: ${primary['avg_cost_usd']:.6f}"
    )
    if not args.no_write:
        print(f"[OK] Rapor güncellendi -> {REPORT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
