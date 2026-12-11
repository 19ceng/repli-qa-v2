"""Golden set değerlendirmesi: python src/eval.py  ->  eval_report.md

Her yönlendirici aynı tests/golden_eval.json üzerinde koşar:
  keyword  : guard + anahtar kelime + fallback (LLM yok, anahtar gerektirmez)
  gemini   : + Gemini enum seçici        (GEMINI_API_KEY varsa)
  openrouter: + OpenRouter/Qwen seçici   (OPENROUTER_API_KEY varsa)
"""

import json
import statistics
import sys
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from decision import CATALOG, FALLBACK, decide  # noqa: E402
from llm_select import from_env  # noqa: E402

GOLDEN = json.loads((ROOT / "tests" / "golden_eval.json").read_text(encoding="utf-8"))
REPORT = ROOT / "eval_report.md"


def audited(selector):
    """LLM'in ham cevabını kaydeder: geçersiz clip_id ve hata sayıları karar katmanından önce ölçülür."""
    log = {"calls": 0, "invalid": 0, "errors": Counter()}

    def call(query, catalog):
        log["calls"] += 1
        try:
            answer = selector(query, catalog)
        except Exception as exc:
            log["errors"][type(exc).__name__] += 1
            raise
        if answer.get("clip_id") not in catalog:
            log["invalid"] += 1
        return answer

    return call, log


def run(name, selector):
    wrapped, log = (audited(selector) if selector else (None, {"calls": 0, "invalid": 0, "errors": Counter()}))
    rows = []
    for item in GOLDEN:
        r = decide(item["query"], wrapped)
        rows.append({**item, "got": r["clip_id"], "layer": r["layer"], "ms": r["latency_ms"],
                     "tokens": r["tokens"], "cost": r["cost_usd"], "reason": r["reason"]})
    n = len(rows)
    lat = sorted(x["ms"] for x in rows)
    by_type = {}
    for t in sorted({x["type"] for x in rows}):
        sub = [x for x in rows if x["type"] == t]
        by_type[t] = (sum(x["got"] == x["expected_clip_id"] for x in sub), len(sub))
    hostile = [x for x in rows if x["type"] in ("attack", "out_of_domain")]
    return {
        "name": name, "rows": rows, "n": n,
        "top1": sum(x["got"] == x["expected_clip_id"] for x in rows) / n,
        "invalid_out": sum(x["got"] not in CATALOG for x in rows) / n,
        "invalid_llm": log["invalid"] / log["calls"] if log["calls"] else 0.0,
        "llm_calls": log["calls"], "llm_errors": dict(log["errors"]),
        "fallback": sum(x["got"] == FALLBACK for x in rows) / n,
        "layers": Counter(x["layer"] for x in rows),
        "avg_ms": statistics.mean(lat), "p95_ms": lat[max(0, round(0.95 * n) - 1)],
        "tokens": sum(x["tokens"] for x in rows) / n, "cost": sum(x["cost"] for x in rows) / n,
        "by_type": by_type,
        "hostile_ok": sum(x["got"] == FALLBACK for x in hostile) / len(hostile),
    }


def pct(x):
    return f"%{x * 100:.1f}"


def section(res):
    lines = [
        f"### {res['name']}",
        "",
        "| Metrik | Değer |",
        "|---|---|",
        f"| Top-1 doğruluk | **{pct(res['top1'])}** ({round(res['top1'] * res['n'])}/{res['n']}) |",
        f"| Geçersiz clip_id (yanıtta) | {pct(res['invalid_out'])} |",
        f"| Geçersiz clip_id (LLM ham çıktısı, {res['llm_calls']} çağrı) | {pct(res['invalid_llm'])} |",
        f"| LLM hataları (zaman aşımı/ağ) | {res['llm_errors'] or 'yok'} |",
        f"| Fallback oranı | {pct(res['fallback'])} |",
        f"| Saldırı + alan dışı -> fallback | {pct(res['hostile_ok'])} |",
        "| Katman dağılımı keyword / llm / fallback | "
        + " / ".join(f"{res['layers'].get(k, 0)} ({pct(res['layers'].get(k, 0) / res['n'])})" for k in ("keyword", "llm", "fallback")) + " |",
        f"| Ortalama gecikme | {res['avg_ms']:.1f} ms |",
        f"| p95 gecikme | {res['p95_ms']:.1f} ms |",
        f"| Sorgu başına token | {res['tokens']:.1f} |",
        f"| Sorgu başına maliyet | ${res['cost']:.6f} |",
        "",
        "Tür bazında: " + ", ".join(f"{t} {ok}/{n}" for t, (ok, n) in res["by_type"].items()),
        "",
        "Yanlış seçimler:",
        "",
    ]
    wrong = [x for x in res["rows"] if x["got"] != x["expected_clip_id"]]
    if not wrong:
        lines.append("- yok")
    for x in wrong:
        lines.append(f"- `{x['id']}` ({x['type']}) \"{x['query'][:70]}\" -> **{x['got']}** [{x['layer']}], beklenen `{x['expected_clip_id']}`")
    return lines + [""]


def main():
    routers = [("keyword (yalnız deterministik)", None)]
    skipped = []
    for provider in ("gemini", "openrouter"):
        sel = from_env(provider)
        if sel:
            routers.append((f"keyword + {sel.label}", sel))
        else:
            skipped.append(provider)
    results = [run(name, sel) for name, sel in routers]
    types = Counter(x["type"] for x in GOLDEN)
    out = [
        "# Lehim Acil v2 · Eval Raporu",
        "",
        f"Tarih: {date.today().isoformat()} · Golden set: `tests/golden_eval.json`, {len(GOLDEN)} soru "
        f"({', '.join(f'{k} {v}' for k, v in sorted(types.items()))}) · Katalog: {len(CATALOG)} klip "
        f"(fallback dahil) · Komut: `python src/eval.py`",
        "",
        "## Yönlendirici karşılaştırması (bonus)",
        "",
        "| Yönlendirici | Top-1 | Geçersiz | Fallback | p95 gecikme | Ort. gecikme | Token/sorgu | $/sorgu |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for r in results:
        out.append(f"| {r['name']} | {pct(r['top1'])} | {pct(r['invalid_out'])} | {pct(r['fallback'])} | "
                   f"{r['p95_ms']:.1f} ms | {r['avg_ms']:.1f} ms | {r['tokens']:.1f} | ${r['cost']:.6f} |")
    for p in skipped:
        out.append(f"| keyword + {p} | çalıştırılmadı: `.env` içinde {p.upper()}_API_KEY yok | | | | | | |")
    out += ["", "## Ayrıntı", ""]
    for r in results:
        out += section(r)
    REPORT.write_text("\n".join(out), encoding="utf-8")
    for r in results:
        print(f"{r['name']}: Top-1 {pct(r['top1'])}, p95 {r['p95_ms']:.1f} ms, ${r['cost']:.6f}/sorgu")
    print("->", REPORT.name)


if __name__ == "__main__":
    main()
