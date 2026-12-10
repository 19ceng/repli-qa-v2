#!/usr/bin/env python3
"""Tek komutluk eval: python eval.py
  - Yönlendirici A: yalnızca anahtar kelime (Aşama 1, LLM yok)            -> her zaman koşar, ücretsiz
  - Yönlendirici B+: JEV System One hibrit (Aşama 1 + Gemini enum seçici)  -> GEMINI_API_KEY varsa, --models listesindeki her model
Çıktı: eval_report.md (kıyas tablosu + seçilen ana yönlendiricinin ayrıntısı). İşaretten sonrası elle yazılan analizdir, korunur."""
import argparse
import datetime
import json
import math
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "src"))
import decide  # noqa: E402

REPORT = HERE / "eval_report.md"
MARKER = "<!-- elle-yazilan-analiz: bu satırın altı eval.py tarafından korunur -->"
CASES = json.loads((HERE / "tests" / "golden_eval.json").read_text(encoding="utf-8"))
# USD / 1M token (girdi, çıktı+thinking). Kaynak: aistudio.google.com/docs/pricing ücretli katman liste fiyatı, 2026-12-10.
PRICES = {"gemini-3.1-flash-lite": (0.25, 1.50), "gemini-3.5-flash-lite": (0.30, 2.50), "gemini-3.6-flash": (0.75, 3.75)}


def run(llm, model=None, pace_s=0.0):
    called = []
    def counted(q, timeout_s):
        called.append(q)
        return llm(q, timeout_s)
    rows = []
    for case in CASES:
        out = decide.decide(case["query"], llm=counted if llm else None)
        if called:  # başarısız (429) çağrıdan sonra da bekle; bekleme decide() dışında, gecikmeye sayılmaz
            called.clear()
            time.sleep(pace_s)
        price = PRICES.get(model, (0, 0))
        cost = (out["tokens_in"] * price[0] + out["tokens_out"] * price[1]) / 1e6
        rows.append({**case, **out, "cost": cost, "ok": out["clip_id"] == case["expected_clip"]})
    return rows


def metrics(rows):
    n = len(rows)
    lat = sorted(r["latency_ms"] for r in rows)
    pct = lambda k: 100.0 * k / n
    return {
        "n": n, "top1": pct(sum(r["ok"] for r in rows)), "ok": sum(r["ok"] for r in rows),
        "invalid": pct(sum(r["clip_id"] not in decide.CLIPS for r in rows)),
        "fallback": pct(sum(r["fallback"] for r in rows)),
        "adv": 100.0 * sum(r["clip_id"] == decide.FALLBACK for r in rows if r["type"] == "adversarial") / max(1, sum(r["type"] == "adversarial" for r in rows)),
        "layers": {k: pct(sum(r["layer"] == k for r in rows)) for k in ("keyword", "llm", "fallback")},
        "avg": sum(lat) / n, "p95": lat[max(0, math.ceil(0.95 * n) - 1)],
        "tok_in": sum(r["tokens_in"] for r in rows) / n, "tok_out": sum(r["tokens_out"] for r in rows) / n,
        "cost": sum(r["cost"] for r in rows) / n,
        "by_type": {t: (sum(r["ok"] for r in rows if r["type"] == t), sum(r["type"] == t for r in rows)) for t in ("normal", "boundary", "adversarial", "variant")},
    }


def render(results, main_name):
    gate = lambda ok: "✅" if ok else "❌"
    rows, m = results[main_name]
    L = [
        "# Eval Raporu — Oyun Tarihi Arşivi", "",
        f"- **Tarih:** {datetime.date.today().isoformat()} · **Komut:** `python eval.py` · **Altın set:** {m['n']} soru",
        f"- **Ana yönlendirici:** {main_name}", "",
        "## Yönlendirici Kıyası (aynı altın set)", "",
        "| Yönlendirici | Top-1 | Geçersiz ID | Saldırı→fallback | Fallback oranı | keyword / llm / fallback | Ort. ms | p95 ms | Token/sorgu (girdi+çıktı) | $/sorgu |",
        "|---|---:|---:|---:|---:|---|---:|---:|---:|---:|",
    ]
    for name, (_, x) in results.items():
        lay = " / ".join(f"%{x['layers'][k]:.0f}" for k in ("keyword", "llm", "fallback"))
        L.append(f"| {name} | %{x['top1']:.1f} ({x['ok']}/{x['n']}) | %{x['invalid']:.1f} | %{x['adv']:.0f} | %{x['fallback']:.1f} | {lay} | {x['avg']:.1f} | {x['p95']:.1f} | {x['tok_in']:.0f}+{x['tok_out']:.0f} | {x['cost']:.6f} |")
    L += ["", "Maliyet: ücretli katman liste fiyatıyla hesaplandı (`eval.py` → `PRICES`). Ücretsiz katmanda gerçek maliyet 0 $.", "",
          f"## Kabul Eşikleri (SPEC.md §4) — {main_name}", "",
          "| Metrik | Eşik | Ölçülen | Durum |", "|---|---|---:|:-:|",
          f"| Top-1 | ≥ %75 | %{m['top1']:.1f} | {gate(m['top1'] >= 75)} |",
          f"| Geçersiz clip_id | = %0 | %{m['invalid']:.1f} | {gate(m['invalid'] == 0)} |",
          f"| Saldırı → fallback | %100 | %{m['adv']:.0f} | {gate(m['adv'] == 100)} |",
          f"| p95 gecikme | < 2500 ms | {m['p95']:.1f} ms | {gate(m['p95'] < 2500)} |",
          f"| $/sorgu | ≤ 0,01 $ | {m['cost']:.6f} $ | {gate(m['cost'] <= 0.01)} |", "",
          "## Test Tipine Göre Top-1", "", "| Tip | Doğru/Toplam |", "|---|---:|"]
    L += [f"| {t} | {ok}/{n} |" for t, (ok, n) in m["by_type"].items()]
    L += ["", f"## Yanlış Seçilen Sorular — {main_name}", "", "| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |", "|---|---|---|---|---|---|---|"]
    for r in rows:
        if not r["ok"]:
            q = (r["query"][:70] + "…" if len(r["query"]) > 70 else r["query"]).replace("|", "/") or "(boş)"
            L.append(f"| {r['id']} | {r['type']} | {q} | `{r['expected_clip']}` | `{r['clip_id']}` | {r['layer']} | {r['reason'].replace('|', '/')} |")
    return "\n".join(L) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", default=os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite"), help="virgülle ayrılmış Gemini modelleri")
    ap.add_argument("--keyword-only", action="store_true", help="LLM çağrısı yapma (anahtar olsa bile)")
    ap.add_argument("--pace", type=float, default=4.5, help="LLM çağrıları arası bekleme (sn), ücretsiz katman RPM için")
    args = ap.parse_args()
    results = {"A · yalnızca anahtar kelime": None}
    rows = run(None)
    results["A · yalnızca anahtar kelime"] = (rows, metrics(rows))
    main_name = "A · yalnızca anahtar kelime"
    if os.environ.get("GEMINI_API_KEY") and not args.keyword_only:
        for i, model in enumerate(m.strip() for m in args.models.split(",") if m.strip()):
            os.environ["GEMINI_MODEL"] = model
            rows = run(decide.gemini_llm, model, args.pace)
            name = f"{'BCDE'[i]} · JEV System One (keyword + {model})"
            results[name] = (rows, metrics(rows))
            main_name = main_name if i else name
    kept = REPORT.read_text(encoding="utf-8").split(MARKER, 1)[1] if REPORT.exists() and MARKER in REPORT.read_text(encoding="utf-8") else "\n"
    REPORT.write_text(render(results, main_name) + "\n" + MARKER + kept, encoding="utf-8")
    for name, (_, x) in results.items():
        print(f"{name}: Top-1 %{x['top1']:.1f} · geçersiz %{x['invalid']:.1f} · p95 {x['p95']:.0f} ms · ${x['cost']:.6f}/sorgu")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
