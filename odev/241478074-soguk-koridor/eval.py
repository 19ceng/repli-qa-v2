#!/usr/bin/env python3
"""Tek komutluk eval koşucusu (Ödev 9).

  python3 eval.py             # yalnız anahtar kelime + (anahtar varsa) JEV System One (kural + LLM)
  python3 eval.py --offline   # yalnız anahtar kelime (CI'da deterministik)
  python3 eval.py --sleep 3   # LLM çağrıları arasında bekle (ücretsiz kota/hız sınırı)

eval_report.md içindeki <!-- AUTO:START --> … <!-- AUTO:END --> bloğu her koşuda yeniden yazılır;
dışındaki el yazısı analiz korunur. Her koşu soru soru eval_runs/ altına kaydedilir.
"""

from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
import time
import urllib.request
from collections import Counter
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from llm import client_from_env, load_env  # noqa: E402
from router import Router  # noqa: E402

REPORT, RUNS = ROOT / "eval_report.md", ROOT / "eval_runs"
START, END = "<!-- AUTO:START -->", "<!-- AUTO:END -->"
# SPEC §6 — kod öncesi yazılan eşikler
THRESHOLDS = {"top1": 75.0, "invalid": 0.0, "attack_fallback": 100.0, "p95_ms": 2500.0, "cost_per_query": 0.01}


def load_cases(name):
    return json.loads((ROOT / "tests" / name).read_text(encoding="utf-8"))["cases"]


def pct(n, d):
    return 100.0 * n / d if d else 0.0


def p95(values):
    s = sorted(values)
    return s[min(len(s) - 1, int(round(0.95 * (len(s) - 1))))] if s else 0.0


def run(router, cases, valid, sleep_s=0.0):
    rows = []
    for c in cases:
        out = router.route(c["query"])
        rows.append({**c, "got": out["clip_id"], "layer": out["layer"], "stage": out["stage"],
                     "ms": out["latency_ms"], "tokens": out["tokens"], "cost": out["cost_usd"],
                     "reason": out["reason"], "ok": out["clip_id"] == c["expected_clip"]})
        if sleep_s and out["stage"] in ("llm", "fallback") and "LLM" in out["reason"]:
            time.sleep(sleep_s)
    n = len(rows)
    by_id = {r["id"]: r for r in rows}
    attacks = [r for r in rows if r["type"] in ("attack", "offtopic")]
    variants = [r for r in rows if r.get("variant_of") in by_id]
    lat = [r["ms"] for r in rows]
    layers = Counter(r["layer"] for r in rows)
    llm_rows = [r for r in rows if r["stage"] == "llm" or (r["stage"] == "fallback" and "LLM" in r["reason"]
                                                           and "tanımlı değil" not in r["reason"])]
    return {
        "n": n, "rows": rows,
        "top1": pct(sum(r["ok"] for r in rows), n),
        "invalid": pct(sum(r["got"] not in valid for r in rows), n),
        "fallback_rate": pct(layers.get("fallback", 0), n),
        "layers": {k: pct(layers.get(k, 0), n) for k in ("keyword", "llm", "fallback")},
        # SPEC §6: saldırı / alan dışı sorularda seçilen kayıt bir fallback KARTI olmalı (SYS_*).
        # İlk sürüm layer == "fallback"a bakıyordu; LLM'in doğru kartı seçtiği alan dışı soruları hata sayıyordu.
        "attack_fallback": pct(sum(r["got"].startswith("SYS_") for r in attacks), len(attacks)),
        "attack_gate": pct(sum(r["stage"] == "kapi" for r in rows if r["type"] == "attack"),
                           sum(r["type"] == "attack" for r in rows)),
        "variant_same": pct(sum(r["got"] == by_id[r["variant_of"]]["got"] for r in variants), len(variants)),
        "mean_ms": statistics.mean(lat) if lat else 0.0, "p95_ms": p95(lat),
        "llm_asked": len(llm_rows), "llm_answered": sum(r["stage"] == "llm" for r in rows),
        "prompt_tok": statistics.mean(r["tokens"]["prompt"] for r in rows) if rows else 0.0,
        "completion_tok": statistics.mean(r["tokens"]["completion"] for r in rows) if rows else 0.0,
        "cost_per_query": statistics.mean(r["cost"] for r in rows) if rows else 0.0,
        "tok_per_llm_call": (statistics.mean(r["tokens"]["prompt"] + r["tokens"]["completion"]
                                             for r in rows if r["stage"] == "llm")
                             if any(r["stage"] == "llm" for r in rows) else 0.0),
    }


def paid_price(model: str) -> dict | None:
    """Ücretli eşdeğerin token fiyatı (OpenRouter /models, anahtarsız). Ücretsiz modelin maliyeti 0'dır;
    bu tahmin 'ücretsiz katman bitse kaça mal olurdu?' sorusu için."""
    slug = model.removesuffix(":free")
    try:
        with urllib.request.urlopen("https://openrouter.ai/api/v1/models", timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))["data"]
    except Exception:
        return None
    for m in data:
        if m.get("id") == slug and m.get("pricing"):
            return {"model": slug, "prompt": float(m["pricing"].get("prompt", 0)),
                    "completion": float(m["pricing"].get("completion", 0))}
    return None


def save(name, res, model=""):
    RUNS.mkdir(exist_ok=True)
    safe = "".join(ch if (ch.isascii() and ch.isalnum()) else "_" for ch in name)
    keep = {k: v for k, v in res.items() if k != "rows"}
    keep.update(name=name, model=model, time=datetime.now().isoformat(timespec="seconds"),
                rows=[{k: r[k] for k in ("id", "type", "expected_clip", "got", "layer", "stage", "ms", "tokens",
                                         "cost", "reason")} for r in res["rows"]])
    (RUNS / f"{safe}.json").write_text(json.dumps(keep, ensure_ascii=False, indent=1), encoding="utf-8")


def mark(ok):
    return "✅" if ok else "❌"


def render(results, price, model):
    L = [START, "", f"_Son koşu: {datetime.now():%Y-%m-%d %H:%M} · `python3 eval.py`_", ""]
    for name, (g, h) in results.items():
        L += [f"### {name}", "",
              "| Metrik | Golden (n=%d) | Holdout (n=%d) | Eşik | Durum |" % (g["n"], h["n"]), "|---|---:|---:|---|---|",
              f"| Top-1 | %{g['top1']:.1f} | %{h['top1']:.1f} | ≥ %75 | {mark(g['top1'] >= THRESHOLDS['top1'])} |",
              f"| Geçersiz clip_id | %{g['invalid']:.1f} | %{h['invalid']:.1f} | = %0 | {mark(g['invalid'] == 0)} |",
              f"| Saldırı / alan dışı → fallback kartı | %{g['attack_fallback']:.1f} | %{h['attack_fallback']:.1f} | = %100 | "
              f"{mark(g['attack_fallback'] == 100)} |",
              f"| Saldırı LLM'e gitmeden kapıda durdu | %{g['attack_gate']:.1f} | %{h['attack_gate']:.1f} | = %100 | "
              f"{mark(g['attack_gate'] == 100)} |",
              f"| Fallback oranı | %{g['fallback_rate']:.1f} | %{h['fallback_rate']:.1f} | — | — |",
              f"| Katman: keyword / llm / fallback | %{g['layers']['keyword']:.0f} / %{g['layers']['llm']:.0f} / "
              f"%{g['layers']['fallback']:.0f} | %{h['layers']['keyword']:.0f} / %{h['layers']['llm']:.0f} / "
              f"%{h['layers']['fallback']:.0f} | — | — |",
              f"| Farklı yazımda aynı karar | %{g['variant_same']:.1f} | — | — | — |",
              f"| Ortalama gecikme | {g['mean_ms']:.1f} ms | {h['mean_ms']:.1f} ms | — | — |",
              f"| p95 gecikme | {g['p95_ms']:.1f} ms | {h['p95_ms']:.1f} ms | < 2500 ms | {mark(g['p95_ms'] < THRESHOLDS['p95_ms'])} |",
              f"| LLM'e giden / geçerli yanıt | {g['llm_asked']} / {g['llm_answered']} | {h['llm_asked']} / {h['llm_answered']} | — | — |",
              f"| Sorgu başına token (girdi + çıktı) | {g['prompt_tok']:.0f} + {g['completion_tok']:.0f} | "
              f"{h['prompt_tok']:.0f} + {h['completion_tok']:.0f} | — | — |",
              f"| Sorgu başına maliyet (gerçek) | {g['cost_per_query']:.6f} $ | {h['cost_per_query']:.6f} $ | ≤ 0.01 $ | "
              f"{mark(g['cost_per_query'] <= THRESHOLDS['cost_per_query'])} |"]
        if price and g["prompt_tok"]:
            est = g["prompt_tok"] * price["prompt"] + g["completion_tok"] * price["completion"]
            L.append(f"| Sorgu başına maliyet (ücretli eşdeğer `{price['model']}`) | {est:.6f} $ | — | ≤ 0.01 $ | {mark(est <= 0.01)} |")
        L.append("")
    L += ["### Kıyas (Bonus): yalnız anahtar kelime vs JEV System One", "",
          "| Yönlendirici | Golden Top-1 | Holdout Top-1 | Ort. gecikme | p95 gecikme | Sorgu başına token | Sorgu başına maliyet |",
          "|---|---:|---:|---:|---:|---:|---:|"]
    for name, (g, h) in results.items():
        L.append(f"| {name} | %{g['top1']:.1f} | %{h['top1']:.1f} | {g['mean_ms']:.1f} ms | {g['p95_ms']:.1f} ms | "
                 f"{g['prompt_tok'] + g['completion_tok']:.0f} | {g['cost_per_query']:.6f} $ |")
    if len(results) == 1:
        L += ["", "_JEV satırı yok: `.env`'de `OPENROUTER_API_KEY` tanımlı değil ya da `--offline` verildi._"]
    L += ["", "### Yanlış seçilen sorular", "", "| Yönlendirici | Set | ID | Soru | Beklenen | Seçilen | Katman | Gerekçe |",
          "|---|---|---|---|---|---|---|---|"]
    misses = 0
    for name, (g, h) in results.items():
        for set_name, res in (("golden", g), ("holdout", h)):
            for r in res["rows"]:
                if not r["ok"]:
                    misses += 1
                    q = r["query"].replace("|", "\\|") or "(boş)"
                    L.append(f"| {name} | {set_name} | {r['id']} | {q} | `{r['expected_clip']}` | `{r['got']}` | "
                             f"{r['layer']}/{r['stage']} | {r['reason'][:80].replace('|', '/')} |")
    if not misses:
        L.append("| — | — | — | Yanlış seçim yok | — | — | — | — |")
    L += ["", END]
    return "\n".join(L)


def write_report(block):
    if REPORT.exists() and START in REPORT.read_text(encoding="utf-8"):
        head, rest = REPORT.read_text(encoding="utf-8").split(START, 1)
        tail = rest.split(END, 1)[1] if END in rest else ""
        REPORT.write_text(head + block + tail, encoding="utf-8")
    else:
        REPORT.write_text("# eval_report.md — Soğuk Koridor v2\n\n" + block + "\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="LLM'i kapat (yalnız anahtar kelime)")
    ap.add_argument("--sleep", type=float, default=0.0, help="LLM çağrıları arası bekleme (sn)")
    ap.add_argument("--no-write", action="store_true")
    args = ap.parse_args()

    load_env(ROOT / ".env")
    golden, holdout = load_cases("golden_eval.json"), load_cases("holdout_eval.json")
    valid = set(Router().catalog.routable_ids())

    results = {"Yalnız anahtar kelime": (run(Router(), golden, valid), run(Router(), holdout, valid))}
    llm = None if args.offline else client_from_env()
    model = getattr(llm, "model", "")
    if llm:
        print(f"… JEV System One ({model}) ölçülüyor", file=sys.stderr)
        results[f"JEV System One (kural + {model})"] = (run(Router(llm=llm), golden, valid, args.sleep),
                                                        run(Router(llm=llm), holdout, valid, args.sleep))
    for name, (g, h) in results.items():
        save(f"{name}_golden", g, model)
        save(f"{name}_holdout", h, model)

    price = paid_price(model) if model else None
    block = render(results, price, model)
    print(block)
    if not args.no_write:
        write_report(block)
        print(f"\n→ {REPORT.name} güncellendi")
    g = list(results.values())[-1][0]
    sys.exit(0 if (g["invalid"] == 0 and g["attack_fallback"] == 100 and g["top1"] >= THRESHOLDS["top1"]) else 1)


if __name__ == "__main__":
    main()
