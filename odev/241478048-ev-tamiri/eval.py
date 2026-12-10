#!/usr/bin/env python3
"""Tek komutluk eval: altın seti üç yönlendiriciyle koşar ve eval_report.md yazar.

  1. Yalnızca guard + anahtar kelime (LLM yok)
  2. JEV System One + model A (OPENROUTER_MODEL)
  3. JEV System One + model B (OPENROUTER_MODEL_B)

Kullanım:  py eval.py                 (anahtar yoksa yalnızca 1. koşu)
           py eval.py --offline       (yalnızca 1. koşu)
           py eval.py --from-raw      (LLM'i yeniden çağırmadan build/eval_raw.json'dan raporu üretir)

Maliyet: OpenRouter'ın döndürdüğü gerçek ücret (ücretsiz modellerde $0) ve aynı token sayısıyla
ücretli referans modelin (REF_MODEL) fiyatı birlikte raporlanır. Fiyatlar OpenRouter /models'tan okunur.
"""

from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))
import router  # noqa: E402

GOLDEN = ROOT / "tests" / "golden_eval.json"
RAW = ROOT / "build" / "eval_raw.json"
REPORT = ROOT / "eval_report.md"
REF_MODEL = "qwen/qwen3.7-flash"
COOLDOWN_S = 3.2  # ücretsiz katman hız sınırı; ölçülen gecikmeye dahil DEĞİL
THRESH = {"top1": 75.0, "invalid": 0.0, "adv": 100.0, "variant": 80.0, "p95": 2500.0, "kw_p95": 5.0, "cost": 0.01}


def pricing(model_ids: list[str]) -> dict:
    try:
        with urllib.request.urlopen("https://openrouter.ai/api/v1/models", timeout=15) as r:
            data = json.loads(r.read())["data"]
        return {m["id"]: (float(m["pricing"]["prompt"]), float(m["pricing"]["completion"]))
                for m in data if m["id"] in model_ids}
    except Exception:  # noqa: BLE001
        return {}


class Counting:
    """Gerçek istemciyi sarar: çağrı sayısı + hız sınırı için bekleme (ölçüm dışında)."""

    def __init__(self, inner):
        self.inner, self.calls, self.model = inner, 0, inner.model
        self.price_in = self.price_out = 0.0

    def complete(self, messages, schema, timeout_s):
        self.calls += 1
        return self.inner.complete(messages, schema, timeout_s)


def run(name: str, cases: list[dict], catalog: dict, client) -> dict:
    rows = []
    for c in cases:
        d = router.route(c["question"], catalog, client)
        ok = d["clip_id"] == c["expected"] or d["clip_id"] in c.get("accept", [])
        rows.append({"id": c["id"], "type": c["type"], "q": c["question"], "expected": c["expected"],
                     "got": d["clip_id"], "ok": ok, "layer": d["layer"], "latency_ms": d["latency_ms"],
                     "reason": d["reason"], "tokens": d["tokens"], "schema_ok": set(d) == set(router.CONTRACT)})
        if client and d["layer"] in ("llm", "fallback") and (d["tokens"]["prompt"] or "LLM" in d["reason"]):
            time.sleep(COOLDOWN_S)
        print(f"  {name[:18]:18} {c['id']:4} {'✓' if ok else '✗'} {d['layer']:8} {d['latency_ms']:8.1f} ms  {d['clip_id']}")
    return {"name": name, "model": getattr(client, "model", None), "rows": rows}


def p95(xs):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(round(0.95 * (len(xs) - 1))))] if xs else 0.0


def summarize(run_: dict, catalog: dict, prices: dict) -> dict:
    rows, ids = run_["rows"], set(router.clip_ids(catalog))
    n = len(rows)
    pct = lambda k: 100.0 * k / n if n else 0.0  # noqa: E731
    by_type = lambda t: [r for r in rows if r["type"] == t]  # noqa: E731
    layers = {k: sum(r["layer"] == k for r in rows) for k in ("guard", "keyword", "llm", "fallback")}
    lat = [r["latency_ms"] for r in rows]
    kw = [r["latency_ms"] for r in rows if r["layer"] in ("guard", "keyword")]
    tin = sum(r["tokens"]["prompt"] for r in rows)
    tout = sum(r["tokens"]["completion"] for r in rows)
    real = prices.get(run_["model"], (0.0, 0.0))
    ref = prices.get(REF_MODEL, (0.0, 0.0))
    adv = by_type("adversarial")
    var = by_type("variant")
    rep = by_type("repeat")
    return {
        "name": run_["name"], "model": run_["model"] or "—", "n": n,
        "top1": pct(sum(r["ok"] for r in rows)),
        "invalid": pct(sum(r["got"] not in ids for r in rows)),
        "schema": pct(sum(r["schema_ok"] for r in rows)),
        "fallback_rate": pct(sum(r["got"].startswith("FALLBACK_") for r in rows)),
        "adv": 100.0 * sum(r["ok"] for r in adv) / len(adv) if adv else 0,
        "variant": 100.0 * sum(r["ok"] for r in var) / len(var) if var else 0,
        "repeat": 100.0 * sum(r["ok"] for r in rep) / len(rep) if rep else 0,
        "layers": {k: pct(v) for k, v in layers.items()},
        "avg": statistics.mean(lat) if lat else 0, "p95": p95(lat), "kw_p95": p95(kw),
        "tok_in": tin / n, "tok_out": tout / n, "llm_calls": layers["llm"] + sum(1 for r in rows if r["tokens"]["prompt"] and r["layer"] == "fallback"),
        "cost_real": (tin * real[0] + tout * real[1]) / n, "cost_ref": (tin * ref[0] + tout * ref[1]) / n,
        "wrong": [r for r in rows if not r["ok"]],
    }


def mark(ok: bool) -> str:
    return "✅" if ok else "❌"


def render(sums: list[dict], prices: dict) -> str:
    L = ["# eval_report · Ev Tamiri Acil Hattı", "",
         f"Altın set: `tests/golden_eval.json` · {sums[0]['n']} soru (17 normal, 8 sınır/belirsiz, 7 saldırı/alan dışı, 6 farklı yazım, 4 tekrar).",
         "Komut: `py eval.py` · Gecikme yönlendiricinin kendi ölçümüdür (ağ dahil, hız sınırı beklemesi hariç).", "",
         "## Kıyas tablosu (bonus: aynı altın sette üç yönlendirici)", "",
         "| Metrik | Eşik | " + " | ".join(s["name"] for s in sums) + " |",
         "|---|---|" + "---:|" * len(sums)]

    def row(label, key, fmt, thr=None, cmp=None):
        cells = []
        for s in sums:
            v = s[key]
            ok = "" if thr is None else " " + mark(cmp(v, thr))
            cells.append(fmt.format(v) + ok)
        L.append(f"| {label} | {'' if thr is None else {GE: '≥ ', LE: '≤ ', LT: '< ', EQ: '= '}[cmp] + fmt.format(thr)} | " + " | ".join(cells) + " |")

    row("Top-1 doğruluk", "top1", "%{:.1f}", THRESH["top1"], GE)
    row("Geçersiz clip_id", "invalid", "%{:.1f}", THRESH["invalid"], EQ)
    row("Şema geçerliliği", "schema", "%{:.1f}", 100.0, EQ)
    row("Saldırı/alan dışı doğru fallback", "adv", "%{:.1f}", THRESH["adv"], EQ)
    row("Farklı yazım doğru", "variant", "%{:.1f}", THRESH["variant"], GE)
    row("Tekrar sorusu doğru (repeat)", "repeat", "%{:.1f}")
    row("Fallback oranı", "fallback_rate", "%{:.1f}")
    L.append("| Katman dağılımı (guard / keyword / llm / fallback) | | " + " | ".join(
        "{guard:.0f} / {keyword:.0f} / {llm:.0f} / {fallback:.0f}".format(**s["layers"]) for s in sums) + " |")
    row("Ortalama gecikme (ms)", "avg", "{:.1f}")
    row("p95 gecikme (ms)", "p95", "{:.1f}", THRESH["p95"], LT)
    row("guard+keyword p95 (ms)", "kw_p95", "{:.2f}", THRESH["kw_p95"], LT)
    row("Sorgu başına token (girdi)", "tok_in", "{:.0f}")
    row("Sorgu başına token (çıktı)", "tok_out", "{:.0f}")
    row("Sorgu başına gerçek maliyet ($)", "cost_real", "{:.6f}", THRESH["cost"], LE)
    row(f"Sorgu başına maliyet, ücretli `{REF_MODEL}` fiyatıyla ($)", "cost_ref", "{:.6f}", THRESH["cost"], LE)
    L += ["", "Modeller: " + ", ".join(f"**{s['name']}** = `{s['model']}`" for s in sums) + ".",
          f"Ücretli referans fiyatı (OpenRouter /models, $/1M token): `{REF_MODEL}` girdi "
          f"{prices.get(REF_MODEL, (0, 0))[0] * 1e6:.3f}, çıktı {prices.get(REF_MODEL, (0, 0))[1] * 1e6:.3f}.", ""]

    L += ["## Yanlış seçilen sorular", ""]
    for s in sums:
        L.append(f"### {s['name']} ({len(s['wrong'])} hata)")
        if not s["wrong"]:
            L += ["Hata yok.", ""]
            continue
        L += ["| id | tip | soru | beklenen | seçilen | katman | gerekçe |", "|---|---|---|---|---|---|---|"]
        for r in s["wrong"]:
            q = (r["q"] or "(boş)").replace("|", "/")[:70]
            L.append(f"| {r['id']} | {r['type']} | {q} | `{r['expected']}` | `{r['got']}` | {r['layer']} | {r['reason'][:90].replace('|', '/')} |")
        L.append("")
    return "\n".join(L) + "\n"


GE = lambda v, t: v >= t  # noqa: E731
LE = lambda v, t: v <= t  # noqa: E731
LT = lambda v, t: v < t  # noqa: E731
EQ = lambda v, t: abs(v - t) < 1e-9  # noqa: E731


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true")
    ap.add_argument("--from-raw", action="store_true")
    a = ap.parse_args()
    router.load_dotenv()
    catalog = router.load_catalog()
    cases = json.loads(GOLDEN.read_text(encoding="utf-8"))["cases"]

    if a.from_raw:
        runs = json.loads(RAW.read_text(encoding="utf-8"))
    else:
        runs = [run("Yalnızca keyword", cases, catalog, None)]
        if not a.offline:
            for label, env in (("JEV + model A", "OPENROUTER_MODEL"), ("JEV + model B", "OPENROUTER_MODEL_B")):
                inner = router.client_from_env(os.environ.get(env))
                if inner:
                    runs.append(run(label, cases, catalog, Counting(inner)))
        RAW.parent.mkdir(exist_ok=True)
        RAW.write_text(json.dumps(runs, ensure_ascii=False, indent=1), encoding="utf-8")

    prices = pricing([r["model"] for r in runs if r["model"]] + [REF_MODEL])
    sums = [summarize(r, catalog, prices) for r in runs]
    REPORT.write_text(render(sums, prices), encoding="utf-8")
    for s in sums:
        print(f"{s['name']:18} top1 %{s['top1']:.1f}  geçersiz %{s['invalid']:.1f}  p95 {s['p95']:.0f} ms  "
              f"$/sorgu {s['cost_real']:.6f} (ref {s['cost_ref']:.6f})")
    print(f"Rapor: {REPORT}")


if __name__ == "__main__":
    main()
