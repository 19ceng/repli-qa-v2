#!/usr/bin/env python3
"""Altın set eval koşucusu → eval_report.md (tek komut).

  python src/eval.py                 # yalnızca anahtar kelime + (anahtar varsa) JEV = anahtar kelime + LLM
  python src/eval.py --strict        # SPEC §6 eşiklerinden biri tutmazsa çıkış kodu 1
  python src/eval.py --providers gemini,openrouter   # bonus: iki LLM'li yönlendiriciyi de kıyasla

Anahtarlar .env'den okunur. Anahtarı olmayan yönlendirici rapora "ölçülmedi" olarak yazılır; sayı uydurulmaz.
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import router  # noqa: E402
from llm_client import client_from_env, load_env  # noqa: E402

GOLDEN = router.ROOT / "tests" / "golden_eval.json"
REPORT = router.ROOT / "eval_report.md"
TYPES = {"normal": "normal", "boundary": "sınır / belirsiz", "adversarial": "alan dışı / saldırı",
         "variant": "farklı yazım"}
THRESHOLDS = {  # SPEC §6 — kod yazılmadan önce belirlendi
    "top1": (75.0, ">="), "invalid": (0.0, "<="), "adv_fallback": (100.0, ">="),
    "emergency_recall": (100.0, ">="), "p95_ms": (2500.0, "<"), "cost_per_query": (0.01, "<="),
}


def pct(n: int, d: int) -> float:
    return round(100.0 * n / d, 1) if d else 0.0


def p95(xs: list[float]) -> float:
    s = sorted(xs)
    return s[min(len(s) - 1, int(round(0.95 * (len(s) - 1))))] if s else 0.0


def run(label: str, llm, golden: Path = GOLDEN) -> dict:
    cases = json.loads(golden.read_text(encoding="utf-8"))
    cat = router.get_catalog()
    router.decide("isinma", llm=None)  # ilk yükleme maliyeti ölçüme karışmasın
    rows = []
    for c in cases:
        d = router.decide(c["query"], llm=llm)
        rows.append({**c, **d, "ok": d["clip_id"] == c["expected_clip"],
                     "must_112": cat.by_id[c["expected_clip"]]["emergency_112"]})
    n = len(rows)
    lat = [r["latency_ms"] for r in rows]
    adv = [r for r in rows if r["type"] == "adversarial"]
    emerg = [r for r in rows if r["must_112"]]
    cost = sum(r["cost_usd"] for r in rows)
    return {
        "label": label, "n": n, "rows": rows, "set": golden.relative_to(router.ROOT).as_posix(),
        "top1": pct(sum(r["ok"] for r in rows), n),
        "invalid": pct(sum(r["clip_id"] not in cat.by_id for r in rows), n),
        "fallback": pct(sum(r["fallback"] for r in rows), n),
        "adv_fallback": pct(sum(r["fallback"] for r in adv), len(adv)),
        "emergency_recall": pct(sum(r["emergency_112"] for r in emerg), len(emerg)),
        "emergency_n": len(emerg),
        "layers": {k: pct(sum(r["layer"] == k for r in rows), n) for k in ("keyword", "llm", "fallback")},
        "by_type": {t: (sum(r["ok"] for r in rows if r["type"] == t), sum(r["type"] == t for r in rows)) for t in TYPES},
        "mean_ms": round(statistics.mean(lat), 2), "p95_ms": round(p95(lat), 2),
        "tokens_in": round(sum(r["tokens_in"] for r in rows) / n, 1),
        "tokens_out": round(sum(r["tokens_out"] for r in rows) / n, 1),
        "cost_per_query": cost / n, "cost_total": cost,
        "llm_calls": sum(r["tokens_in"] > 0 for r in rows),
    }


def check(m: dict) -> list[str]:
    fails = []
    for k, (lim, op) in THRESHOLDS.items():
        v = m[k]
        ok = v >= lim if op == ">=" else v <= lim if op == "<=" else v < lim
        if not ok:
            fails.append(f"{k} = {v} (eşik {op} {lim})")
    return fails


def fmt_cost(x: float) -> str:
    return f"${x:.6f}" if x else "$0"


def render(results: list[dict], skipped: list[str], primary: dict) -> str:
    L = [f"# Eval Raporu — `9241478122-ilk-yardim` (v2)", "",
         f"- **Tarih:** {date.today().isoformat()}  ·  **Komut:** `python src/eval.py" + ("" if primary["set"] == "tests/golden_eval.json" else f" --set {primary['set']}") + "`",
         f"- **Soru seti:** {primary['n']} soru (`{primary['set']}`) — "
         + ", ".join(f"{v}: {primary['by_type'][k][1]}" for k, v in TYPES.items()),
         f"- **Eşiklerin değerlendirildiği yönlendirici:** {primary['label']}", ""]

    L += ["## Yönlendirici kıyası (bonus)", "",
          "| Metrik | " + " | ".join(r["label"] for r in results) + " |",
          "|---|" + "---|" * len(results)]
    rowdefs = [
        ("Top-1 doğruluk", lambda m: f"%{m['top1']}"),
        ("Geçersiz clip_id", lambda m: f"%{m['invalid']}"),
        ("Fallback oranı", lambda m: f"%{m['fallback']}"),
        ("Saldırı / alan dışı → fallback", lambda m: f"%{m['adv_fallback']}"),
        ("Hayati durumda 112 bandı (recall)", lambda m: f"%{m['emergency_recall']} ({m['emergency_n']} soru)"),
        ("Katman: keyword / llm / fallback", lambda m: " / ".join(f"%{m['layers'][k]}" for k in ("keyword", "llm", "fallback"))),
        ("Ortalama gecikme", lambda m: f"{m['mean_ms']} ms"),
        ("p95 gecikme", lambda m: f"{m['p95_ms']} ms"),
        ("LLM çağrısı", lambda m: f"{m['llm_calls']} / {m['n']}"),
        ("Sorgu başına token (girdi + çıktı)", lambda m: f"{m['tokens_in']} + {m['tokens_out']}"),
        ("Sorgu başına maliyet", lambda m: fmt_cost(m["cost_per_query"])),
        ("Toplam maliyet (tüm set)", lambda m: fmt_cost(m["cost_total"])),
    ] + [(f"Top-1 · {v}", (lambda k: lambda m: f"{m['by_type'][k][0]}/{m['by_type'][k][1]}")(k)) for k, v in TYPES.items()]
    for name, f in rowdefs:
        L.append(f"| {name} | " + " | ".join(f(m) for m in results) + " |")
    for s in skipped:
        L.append(f"\n> **Ölçülmedi:** {s}")
    L.append("")

    L += ["## SPEC §6 eşikleri", ""]
    fails = check(primary)
    for k, (lim, op) in THRESHOLDS.items():
        mark = "✗" if any(f.startswith(k + " ") for f in fails) else "✓"
        L.append(f"- {mark} `{k}` = {primary[k]} (eşik {op} {lim})")
    L.append("")

    for m in results:
        miss = [r for r in m["rows"] if not r["ok"]]
        L += [f"## Yanlış seçilen sorular — {m['label']} ({len(miss)})", ""]
        if not miss:
            L.append("Yok.")
        else:
            L += ["| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |", "|---|---|---|---|---|---|---|"]
            for r in miss:
                q = r["query"].replace("|", "\\|")
                L.append(f"| {r['id']} | {r['type']} | {q} | `{r['expected_clip']}` | `{r['clip_id']}` | {r['layer']} | {r['reason']} |")
        L.append("")
    return "\n".join(L)


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--providers", default="", help="virgülle: gemini,openrouter (boş: .env'deki LLM_PROVIDER)")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--out", default=str(REPORT))
    ap.add_argument("--set", default=str(GOLDEN), help="soru seti (ör. tests/heldout_eval.json)")
    args = ap.parse_args()
    load_env(router.ROOT / ".env")

    golden = Path(args.set).resolve()
    results = [run("Yalnızca anahtar kelime", None, golden)]
    skipped = []
    providers = [p for p in args.providers.split(",") if p] or [None]
    for p in providers:
        client = client_from_env(p)
        name = p or "LLM_PROVIDER"
        if client is None:
            skipped.append(f"JEV ({name}) — API anahtarı yok. `.env` içine anahtarı yazıp `python src/eval.py` tekrar çalıştırılmalı.")
            continue
        results.append(run(f"JEV: anahtar kelime + {client.label}", client, golden))

    primary = results[-1]
    Path(args.out).write_text(render(results, skipped, primary) + "\n", encoding="utf-8")
    for m in results:
        print(f"{m['label']:<45} top1 %{m['top1']:<5} fallback %{m['fallback']:<5} p95 {m['p95_ms']} ms  "
              f"maliyet/sorgu {fmt_cost(m['cost_per_query'])}")
    for s in skipped:
        print("ölçülmedi:", s)
    fails = check(primary)
    if fails:
        print("Eşik dışı:", "; ".join(fails))
    print(f"→ {args.out}")
    return 1 if (args.strict and fails) else 0


if __name__ == "__main__":
    sys.exit(main())
