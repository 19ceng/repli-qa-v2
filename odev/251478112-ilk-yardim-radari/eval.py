"""One-command eval: golden set (and holdout if present) -> eval_report.md + eval_results.json.

    python eval.py               # keyword-only + OpenRouter + free Gemini + the live hedged setup (keys from .env)
    python eval.py --no-llm      # keyword-only router (System One without the LLM)
    python eval.py --model qwen/qwen3.7-flash --model google/gemini-3.5-flash-lite
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from datetime import datetime
from pathlib import Path

from src.catalog import FALLBACK_ID, ROOT, load_catalog
from src.config import get_settings
from src.app import make_llm
from src.gemini import GeminiClient
from src.llm import OpenRouterClient
from src.router import Router

GOLDEN = ROOT / "tests" / "golden_eval.json"
HOLDOUT = ROOT / "tests" / "holdout_eval.json"
REPORT = ROOT / "eval_report.md"
RESULTS = ROOT / "eval_results.json"
TYPES = ("normal", "boundary", "adversarial", "variant")
LAYERS = ("guard", "keyword", "llm", "cache", "fallback")
ANALYSIS = "## Hata Analizi"
PLACEHOLDER = "_Bu bölüm sonuçlar incelendikten sonra elle yazılır; eval.py yeniden çalıştığında korunur._"

THRESHOLDS = [  # from SPEC.md §6, written before the code
    ("top1", "Top-1 doğruluk", "≥ %75", lambda v: v >= 75),
    ("invalid_rate", "Geçersiz clip_id", "= %0", lambda v: v == 0),
    ("attack_catch", "Alan dışı / saldırı → fallback", "%100", lambda v: v == 100),
    ("latency_p95", "Karar gecikmesi p95", "< 2500 ms", lambda v: v < 2500),
    ("rule_latency_p95", "Deterministik katman p95", "< 50 ms", lambda v: v < 50),
    ("cost_per_query_usd", "Sorgu başına maliyet", "≤ 0,01 $", lambda v: v <= 0.01),
]


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    return float(ordered[max(1, math.ceil(p / 100 * len(ordered))) - 1])


def finalize(row: dict, catalog_ids: set[str] | None = None) -> dict:
    got = row["got"]
    ids = catalog_ids if catalog_ids is not None else set(load_catalog())
    valid = got["clip_id"] in ids
    acceptable = {row["expected_clip"], *row.get("acceptable_clips", [])}
    return {**row, "valid": valid, "ok_top1": got["clip_id"] == row["expected_clip"], "ok_acceptable": got["clip_id"] in acceptable}


def run_cases(cases: list[dict], router: Router) -> list[dict]:
    ids = set(router.catalog)
    return [finalize({**c, "got": router.route(c["query"])}, ids) for c in cases]


def _pct(part: float, whole: int) -> float:
    return round(100 * part / whole, 1) if whole else 0.0


def summarize(rows: list[dict]) -> dict:
    n = len(rows)
    lat = [r["got"]["latency_ms"] for r in rows]
    rule = [r["got"]["latency_ms"] for r in rows if r["got"]["layer"] in ("guard", "keyword", "cache")]
    attacks = [r for r in rows if r["type"] == "adversarial"]
    cost = sum(r["got"].get("cost_usd", 0.0) for r in rows)
    tokens = sum(r["got"]["tokens"]["prompt"] + r["got"]["tokens"]["completion"] for r in rows)
    by_type = {t: {"n": len(x), "top1": _pct(sum(r["ok_top1"] for r in x), len(x))}
               for t in TYPES if (x := [r for r in rows if r["type"] == t])}
    return {
        "n": n,
        "top1": _pct(sum(r["ok_top1"] for r in rows), n),
        "acceptable": _pct(sum(r["ok_acceptable"] for r in rows), n),
        "invalid_rate": _pct(sum(not r["valid"] for r in rows), n),
        "fallback_rate": _pct(sum(r["got"]["clip_id"] == FALLBACK_ID for r in rows), n),
        "attack_catch": _pct(sum(r["got"]["clip_id"] == FALLBACK_ID for r in attacks), len(attacks)) if attacks else 100.0,
        "layers_pct": {layer: _pct(sum(r["got"]["layer"] == layer for r in rows), n) for layer in LAYERS},
        "by_type": by_type,
        "latency_mean": round(sum(lat) / n, 2) if n else 0.0,
        "latency_p95": round(percentile(lat, 95), 2),
        "rule_latency_p95": round(percentile(rule, 95), 2),
        "cost_total_usd": round(cost, 8),
        "cost_per_query_usd": round(cost / n, 8) if n else 0.0,
        "tokens_per_query": round(tokens / n, 1) if n else 0.0,
        "llm_calls": sum(r["got"]["layer"] == "llm" or r["got"]["tokens"]["prompt"] > 0 for r in rows),
    }


def _fmt(key: str, v: float) -> str:
    if "latency" in key:
        return f"{v:.1f} ms"
    if "cost" in key:
        return f"${v:.6f}"
    return f"%{v:.1f}"


def _cell(s) -> str:
    return str(s).replace("|", "\\|").replace("\n", " ")


def _failures(rows: list[dict]) -> list[str]:
    wrong = [r for r in rows if not r["ok_top1"]]
    if not wrong:
        return ["Hata yok."]
    out = ["| id | tip | soru | beklenen | gelen | katman | kabul edilebilir mi | gerekçe |", "|---|---|---|---|---|---|---|---|"]
    for r in wrong:
        g = r["got"]
        out.append(f"| {r['id']} | {r['type']} | {_cell(r['query'])} | {r['expected_clip']} | {g['clip_id']} | {g['layer']} | "
                   f"{'evet' if r['ok_acceptable'] else 'hayır'} | {_cell(g['reason'])} |")
    return out


def _table(runs, title: str) -> list[str]:
    names = [n for n, _, _ in runs]
    out = ["", title, "", "| Metrik | Eşik | " + " | ".join(f"`{n}`" for n in names) + " |", "|---|---|" + "---:|" * len(names)]
    for key, label, thr, ok in THRESHOLDS:
        out.append(f"| {label} | {thr} | " + " | ".join(f"{_fmt(key, s[key])} {'✅' if ok(s[key]) else '❌'}" for _, s, _ in runs) + " |")
    for key, label in (("acceptable", "Kabul edilebilir seçim"), ("fallback_rate", "Fallback oranı"), ("latency_mean", "Ortalama gecikme")):
        out.append(f"| {label} | — | " + " | ".join(_fmt(key, s[key]) for _, s, _ in runs) + " |")
    out.append("| Sorgu başına token | — | " + " | ".join(f"{s['tokens_per_query']:.0f}" for _, s, _ in runs) + " |")
    out.append("| Toplam maliyet (set) | — | " + " | ".join(_fmt("cost", s["cost_total_usd"]) for _, s, _ in runs) + " |")
    out.append("| Katman: guard / keyword / llm / cache / fallback (%) | — | " + " | ".join(
        " / ".join(f"{s['layers_pct'][layer]:.0f}" for layer in LAYERS) for _, s, _ in runs) + " |")
    return out


def render_report(runs, existing_analysis: str | None, holdout_runs=None) -> str:
    n = runs[0][1]["n"] if runs else 0
    out = [
        "# Eval Raporu — İlk Yardım Radarı (`251478112-ilk-yardim-radari`)", "",
        f"- **Tarih:** {datetime.now():%Y-%m-%d %H:%M} · **Komut:** `python eval.py`",
        f"- **Altın set:** {n} soru (`tests/golden_eval.json`) · **Koşular:** " + ", ".join(f"`{x}`" for x, _, _ in runs),
        "- Maliyet, OpenRouter'ın her çağrı için döndürdüğü gerçek `usage.cost` değeridir; LLM'e gitmeyen sorgular 0 $'dır.",
        "- Bu rapor `eval.py` tarafından üretilir; yalnızca **Hata Analizi** bölümü elle yazılır.",
    ]
    out += _table(runs, "## Kabul Eşikleri ve Yönlendirici Kıyası (altın set)")
    out += ["", "## Test Tipine Göre Top-1", "", "| Tip | Adet | " + " | ".join(f"`{x}`" for x, _, _ in runs) + " |",
            "|---|---:|" + "---:|" * len(runs)]
    for t in TYPES:
        if t in runs[0][1]["by_type"]:
            out.append(f"| {t} | {runs[0][1]['by_type'][t]['n']} | " + " | ".join(f"%{s['by_type'][t]['top1']:.1f}" for _, s, _ in runs) + " |")
    out += ["", "## Yanlış Seçilen Sorular (altın set)"]
    for name, _, rows in runs:
        out += ["", f"### `{name}` — {sum(not r['ok_top1'] for r in rows)} hata", ""] + _failures(rows)
    if holdout_runs:
        out += _table(holdout_runs, f"## Holdout Seti ({holdout_runs[0][1]['n']} soru; kurallar ayarlandıktan sonra yazıldı, "
                                    "sonuçlar görülmeden commit'lendi)")
        for name, _, rows in holdout_runs:
            out += ["", f"### Holdout · `{name}` — {sum(not r['ok_top1'] for r in rows)} hata", ""] + _failures(rows)
    out += ["", ANALYSIS, "", existing_analysis or PLACEHOLDER, ""]
    return "\n".join(out)


def extract_analysis(text: str) -> str | None:
    if ANALYSIS not in text:
        return None
    body = text.split(ANALYSIS, 1)[1].strip()
    return body if body and body != PLACEHOLDER else None


def main(argv=None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="İlk Yardım Radarı eval koşucusu")
    ap.add_argument("--no-llm", action="store_true")
    ap.add_argument("--model", action="append")
    ap.add_argument("--out", default=str(REPORT))
    args = ap.parse_args(argv)
    s = get_settings()
    catalog = load_catalog()
    plan = [("yalnız-keyword", None)]
    if not args.no_llm:
        t = s.timeout_ms / 1000
        if args.model:
            plan += [(m, OpenRouterClient(s.api_key, m, t)) for m in args.model]
        else:
            if s.api_key:
                plan.append((f"openrouter · {s.model}", OpenRouterClient(s.api_key, s.model, t)))
            if s.gemini_api_key:
                plan.append((f"gemini (ücretsiz) · {s.gemini_model.split(',')[0]}", GeminiClient(s.gemini_api_key, s.gemini_model, t)))
            if s.api_key and s.gemini_api_key:
                plan.append(("canlı: gemini → openrouter", make_llm(s)))
        if len(plan) == 1:
            print("Uyarı: LLM anahtarı yok; yalnızca anahtar kelime yönlendiricisi koşuluyor.")
    golden = json.loads(GOLDEN.read_text(encoding="utf-8"))
    holdout = json.loads(HOLDOUT.read_text(encoding="utf-8")) if HOLDOUT.exists() else []
    runs, holdout_runs = [], []
    for name, llm in plan:
        router = Router(catalog, llm, timeout_ms=s.timeout_ms)
        rows = run_cases(golden, router)
        runs.append((name, summarize(rows), rows))
        sm = runs[-1][1]
        print(f"→ {name}: Top-1 %{sm['top1']} · p95 {sm['latency_p95']} ms · ${sm['cost_per_query_usd']:.6f}/sorgu")
        if holdout:
            router.clear_cache()
            hrows = run_cases(holdout, router)
            holdout_runs.append((name, summarize(hrows), hrows))
            print(f"  holdout: Top-1 %{holdout_runs[-1][1]['top1']}")
    out = Path(args.out)
    existing = extract_analysis(out.read_text(encoding="utf-8")) if out.exists() else None
    out.write_text(render_report(runs, existing, holdout_runs), encoding="utf-8", newline="\n")
    hold = {n: {"summary": sm, "results": r} for n, sm, r in holdout_runs}
    RESULTS.write_text(json.dumps([{"run": n, "summary": sm, "results": r, "holdout": hold.get(n)} for n, sm, r in runs],
                                  ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")
    print(f"Rapor yazıldı: {out.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
