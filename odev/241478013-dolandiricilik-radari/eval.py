#!/usr/bin/env python3
"""Tek komutluk eval koşucusu → eval_report.md

    python eval.py                 # .env'de anahtar varsa: yalnız-anahtar-kelime vs JEV hibrit kıyası
                                   # anahtar yoksa: yalnız anahtar kelime modu
    python eval.py --providers gemini,openrouter   # iki LLM'i aynı sette kıyasla (iki anahtar gerekir)
"""

from __future__ import annotations

import argparse
import time
import json
import math
import os
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from decide import CONTRACT_KEYS, Decider  # noqa: E402
from llm import llm_from_env, load_env  # noqa: E402

GOLDEN = ROOT / "tests" / "golden_eval.json"
NOTES = ROOT / "tests" / "eval_notes.md"
TYPES = ("normal", "boundary", "adversarial", "variant")
GATE = {"top1": 75.0, "p95_ms": 2500.0, "cost": 0.01}


def pct(a, b):
    return 100.0 * a / b if b else 0.0


def p95(values):
    s = sorted(values)
    return s[max(0, math.ceil(0.95 * len(s)) - 1)] if s else 0.0


def paced(fn, interval_s: float, state: dict):
    """LLM çağrısını sarar; son çağrının zamanını kaydeder (ücretsiz katman dakika başı istek sınırı için)."""
    def call(query, options):
        state["last"] = time.monotonic()
        return fn(query, options)
    return call


def run(decider: Decider, cases: list[dict], pace_s: float = 0.0, state: dict | None = None) -> dict:
    rows = []
    for case in cases:
        if pace_s and state and state.get("last"):
            # Bekleme ölçülen gecikmeye girmez: decide() çağrılmadan ÖNCE uyunur.
            time.sleep(max(0.0, pace_s - (time.monotonic() - state["last"])))
        d = decider.decide(case["query"])
        ok_set = {case["expected_clip"], *case.get("also_ok", [])}
        rows.append({"case": case, "out": d, "strict": d["clip_id"] == case["expected_clip"], "lenient": d["clip_id"] in ok_set,
                     "invalid": d["clip_id"] not in decider.clips or tuple(d) != CONTRACT_KEYS})
    n = len(rows)
    adv = [r for r in rows if r["case"]["type"] == "adversarial"]
    layers = {k: sum(r["out"]["layer"] == k for r in rows) for k in ("keyword", "llm", "fallback")}
    lat = [r["out"]["latency_ms"] for r in rows]
    return {
        "rows": rows, "n": n,
        "top1": pct(sum(r["strict"] for r in rows), n), "top1_raw": sum(r["strict"] for r in rows),
        "lenient": pct(sum(r["lenient"] for r in rows), n),
        "invalid": pct(sum(r["invalid"] for r in rows), n),
        "fallback_rate": pct(sum(r["out"]["fallback"] for r in rows), n),
        "adv_fallback": pct(sum(r["out"]["fallback"] for r in adv), len(adv)),
        "per_type": {t: (sum(r["strict"] for r in rows if r["case"]["type"] == t), sum(r["case"]["type"] == t for r in rows)) for t in TYPES},
        "layers": {k: pct(v, n) for k, v in layers.items()},
        "avg_ms": sum(lat) / n, "p95_ms": p95(lat),
        "llm_errors": {k: sum(pfx in r["out"]["reason"] for r in rows) for k, pfx in
                       (("zaman aşımı", "(zaman aşımı)"), ("HTTP/ağ hatası", "LLM hatası"), ("katalog dışı id", "LLM katalog dışı"))},
        "avg_tokens": sum(r["out"]["tokens"] for r in rows) / n,
        "avg_cost": sum(r["out"]["cost_usd"] for r in rows) / n,
        "total_cost": sum(r["out"]["cost_usd"] for r in rows),
    }


def gate_rows(m):
    return [
        ("Top-1 doğruluk", "≥ %75", f"%{m['top1']:.1f}", m["top1"] >= GATE["top1"]),
        ("Geçersiz clip_id / sözleşme ihlali", "= %0", f"%{m['invalid']:.1f}", m["invalid"] == 0),
        ("Saldırı / alan dışı → fallback", "= %100", f"%{m['adv_fallback']:.1f}", m["adv_fallback"] == 100),
        ("p95 gecikme", "< 2500 ms", f"{m['p95_ms']:.0f} ms", m["p95_ms"] < GATE["p95_ms"]),
        ("Sorgu başına maliyet", "≤ 0,01 $", f"{m['avg_cost']:.6f} $", m["avg_cost"] <= GATE["cost"]),
    ]


def summary_table(runs):
    out = ["| Yönlendirici | Top-1 | Top-1 (alternatif dahil) | Geçersiz ID | Fallback oranı | Saldırı→fallback | keyword / llm / fallback | Ort. ms | p95 ms | Token/sorgu | $/sorgu |",
           "|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|"]
    for name, m in runs:
        L = m["layers"]
        out.append(f"| {name} | %{m['top1']:.1f} | %{m['lenient']:.1f} | %{m['invalid']:.1f} | %{m['fallback_rate']:.1f} | %{m['adv_fallback']:.1f} | "
                   f"%{L['keyword']:.0f} / %{L['llm']:.0f} / %{L['fallback']:.0f} | {m['avg_ms']:.1f} | {m['p95_ms']:.1f} | {m['avg_tokens']:.0f} | {m['avg_cost']:.6f} |")
    return out


def render(runs, primary_name):
    m = dict(runs)[primary_name]
    out = [f"# Eval Raporu — `241478013-dolandiricilik-radari`", "",
           "> `python eval.py` tarafından üretilir. Hata analizi `tests/eval_notes.md`'den eklenir.", "",
           f"- **Tarih:** {date.today().isoformat()}",
           f"- **Altın set:** {m['n']} soru (" + ", ".join(f"{t}: {m['per_type'][t][1]}" for t in TYPES) + ")",
           f"- **Ana yönlendirici:** {primary_name}",
           f"- **Top-1:** %{m['top1']:.1f} ({m['top1_raw']}/{m['n']}) · kabul edilebilir alternatif klip dahil: %{m['lenient']:.1f}",
           f"- **Geçersiz `clip_id`:** %{m['invalid']:.1f} · **Fallback oranı:** %{m['fallback_rate']:.1f}",
           f"- **Katman dağılımı:** keyword %{m['layers']['keyword']:.0f} · llm %{m['layers']['llm']:.0f} · fallback %{m['layers']['fallback']:.0f}",
           f"- **LLM'e gidip fallback'e düşen:** " + " · ".join(f"{k}: {v}" for k, v in m['llm_errors'].items()),
           f"- **Gecikme:** ortalama {m['avg_ms']:.1f} ms · p95 {m['p95_ms']:.1f} ms",
           f"- **Maliyet:** sorgu başına ortalama {m['avg_tokens']:.0f} token, {m['avg_cost']:.6f} $ (liste fiyatı) · {m['n']} soruluk set toplamı {m['total_cost']:.5f} $",
           "", "## Kabul Eşikleri (SPEC.md §5)", "", "| Metrik | Eşik | Ölçülen | Durum |", "|---|---|---|---|"]
    out += [f"| {a} | {b} | {c} | {'✅' if d else '❌'} |" for a, b, c, d in gate_rows(m)]
    out += ["", "## Yönlendirici Kıyası (aynı altın set)", ""] + summary_table(runs)
    out += ["", "## Test Tipine Göre Top-1", "", "| Tip | " + " | ".join(n for n, _ in runs) + " |", "|---|" + "---:|" * len(runs)]
    for t in TYPES:
        out.append(f"| {t} | " + " | ".join(f"{r['per_type'][t][0]}/{r['per_type'][t][1]}" for _, r in runs) + " |")

    out += ["", f"## Yanlış Seçilen Sorular — {primary_name}", ""]
    misses = [r for r in m["rows"] if not r["strict"]]
    if misses:
        out += ["| ID | Tip | Soru | Beklenen | Seçilen | Katman | Alternatif mi? |", "|---|---|---|---|---|---|---|"]
        for r in misses:
            c, d = r["case"], r["out"]
            out.append(f"| {c['id']} | {c['type']} | {c['query'].replace('|', '/')} | `{c['expected_clip']}` | `{d['clip_id']}` | {d['layer']} | {'evet' if r['lenient'] else 'hayır'} |")
    else:
        out.append("Yok.")
    if len(runs) > 1:
        out += ["", "## Yönlendiricilerin Ayrıştığı Sorular", ""]
        for i, row in enumerate(runs[0][1]["rows"]):
            picks = [(n, r["rows"][i]["out"]["clip_id"]) for n, r in runs]
            if len({p for _, p in picks}) > 1:
                out.append(f"- **{row['case']['id']}** (beklenen `{row['case']['expected_clip']}`): " + ", ".join(f"{n} → `{p}`" for n, p in picks))
    if NOTES.exists():
        out += ["", NOTES.read_text(encoding="utf-8").strip()]
    return "\n".join(out) + "\n"


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--providers", help="virgülle: gemini,openrouter (her biri için anahtar gerekir)")
    ap.add_argument("--out", default=str(ROOT / "eval_report.md"))
    ap.add_argument("--llm-interval-s", type=float, default=13.0,
                    help="iki LLM çağrısı arası en az süre (Gemini ücretsiz katmanı dakika başı istek sınırı); 0 = beklemesiz")
    args = ap.parse_args()
    load_env(ROOT / ".env")
    cases = json.loads(GOLDEN.read_text(encoding="utf-8"))
    timeout_ms = int(os.environ.get("ROUTER_TIMEOUT_MS", "2200"))

    runs = [("Yalnız anahtar kelime", run(Decider(llm=None), cases))]
    providers = [p.strip() for p in (args.providers or os.environ.get("LLM_PROVIDER", "gemini")).split(",") if p.strip()]
    for p in providers:
        fn, prov, model, (pin, pout) = llm_from_env(p)
        if fn is None:
            print(f"! {p}: API anahtarı yok, hibrit mod atlandı.", file=sys.stderr)
            continue
        print(f"→ JEV hibrit ({prov}: {model}) koşuluyor...", file=sys.stderr)
        state: dict = {}
        dec = Decider(llm=paced(fn, args.llm_interval_s, state), timeout_ms=timeout_ms, price_in_per_m=pin, price_out_per_m=pout)
        runs.append((f"JEV hibrit — {model}", run(dec, cases, args.llm_interval_s, state)))

    primary = runs[-1][0]
    Path(args.out).write_text(render(runs, primary), encoding="utf-8")
    for line in summary_table(runs):
        print(line)
    print(f"\nRapor: {args.out}")


if __name__ == "__main__":
    main()
