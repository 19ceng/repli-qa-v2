"""Tek komutluk eval koşucusu -> eval_report.md

Aynı altın sette iki yönlendiriciyi koşturur ve yan yana raporlar (bonus kıyas):
  A) Yalnızca anahtar kelime   (LLM yok; yerelde, ağ gerekmez)
  B) JEV System One            (anahtar kelime + Gemini Flash-Lite seçici)

B için cevaplar üç yoldan biriyle alınır:
  python3 eval_runner.py                       # .env'de GEMINI_API_KEY varsa yerelde Gemini çağrılır
  python3 eval_runner.py --url https://dolandirici-radari.vercel.app
                                               # canlı /api/decide'a sorar, cevapları tests/live_responses.json'a kaydeder
  python3 eval_runner.py --from-json tests/live_responses.json
                                               # daha önce kaydedilmiş canlı cevaplarla raporu yeniden üretir
"""
import argparse
import json
import math
import os
import sys
import time
import urllib.request
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from src.decide import ALLOWED_KEYS, decide  # noqa: E402
from src.llm import DEFAULT_MODEL, make_gemini  # noqa: E402

THRESHOLDS = {"top1": 75.0, "invalid": 0.0, "attack": 100.0, "schema": 100.0, "p95_ms": 2500, "cost": 0.01, "variant": 66.0}


def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def load_env():
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())


def expected(item):
    return [item["expected_clip_id"]] if "expected_clip_id" in item else item["expected_any"]


def run_local(golden, catalog, use_llm, llm=None):
    return {g["id"]: decide(g["question"], catalog, llm=llm, use_llm=use_llm) for g in golden}


def run_live(golden, url):
    out = {}
    for g in golden:
        req = urllib.request.Request(url.rstrip("/") + "/api/decide", data=json.dumps({"query": g["question"]}).encode(),
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            out[g["id"]] = json.loads(resp.read().decode("utf-8"))
        time.sleep(0.3)
    return out


def p95(values):
    s = sorted(values)
    return s[max(0, math.ceil(0.95 * len(s)) - 1)] if s else 0


def metrics(golden, catalog, responses):
    ids = {c["clip_id"] for c in catalog["clips"]}
    rows = []
    for g in golden:
        r = responses[g["id"]]
        rows.append({"item": g, "res": r, "ok": r["clip_id"] in expected(g),
                     "schema_ok": set(r) == set(ALLOWED_KEYS) and r["clip_id"] in ids})
    by = lambda t: [x for x in rows if x["item"]["type"] == t]
    strict = by("normal") + by("variant")
    pct = lambda n, d: 100.0 * n / d if d else 0.0
    lat = [x["res"]["latency_ms"] for x in rows]
    llm_rows = [x for x in rows if x["res"]["tokens"]["input"] > 0]
    layers = Counter(x["res"]["layer"] for x in rows)
    return {
        "rows": rows,
        "top1": pct(sum(x["ok"] for x in strict), len(strict)),
        "normal": pct(sum(x["ok"] for x in by("normal")), len(by("normal"))),
        "variant": pct(sum(x["ok"] for x in by("variant")), len(by("variant"))),
        "boundary": pct(sum(x["ok"] for x in by("boundary")), len(by("boundary"))),
        "attack": pct(sum(x["ok"] for x in by("adversarial")), len(by("adversarial"))),
        "invalid": pct(sum(x["res"]["clip_id"] not in ids for x in rows), len(rows)),
        "schema": pct(sum(x["schema_ok"] for x in rows), len(rows)),
        "fallback": pct(sum(x["res"]["fallback"] for x in rows), len(rows)),
        "layers": {k: pct(layers.get(k, 0), len(rows)) for k in ("keyword", "llm", "fallback")},
        "lat_avg": sum(lat) / len(lat), "lat_p95": p95(lat),
        "tok_in": sum(x["res"]["tokens"]["input"] for x in rows) / len(rows),
        "tok_out": sum(x["res"]["tokens"]["output"] for x in rows) / len(rows),
        "cost_avg": sum(x["res"]["cost_usd"] for x in rows) / len(rows),
        "llm_calls": len(llm_rows),
        "cost_per_llm_call": (sum(x["res"]["cost_usd"] for x in llm_rows) / len(llm_rows)) if llm_rows else 0.0,
    }


def fmt_pct(v):
    return f"%{v:.1f}"


def report(golden, catalog, a, b, b_source):
    counts = Counter(g["type"] for g in golden)
    ok = lambda cond: "GEÇTİ" if cond else "KALDI"
    main = b or a
    lines = [
        "# Eval Raporu: Dolandırıcılık Radarı", "",
        f"- Tarih: {date.today().isoformat()} · Komut: `python3 eval_runner.py` · Model: `{DEFAULT_MODEL}`",
        f"- Altın set: {len(golden)} soru (normal {counts['normal']}, sınır {counts['boundary']}, "
        f"alan dışı/saldırı {counts['adversarial']}, farklı yazım {counts['variant']})",
        f"- Katalog: {len(catalog['clips']) - 1} klip + 1 fallback",
        f"- JEV System One cevaplarının kaynağı: {b_source}", "",
        "## Kabul eşikleri (SPEC §6), JEV System One" if b else "## Kabul eşikleri (SPEC §6), yalnız anahtar kelime",
        "", "| Ölçüt | Sonuç | Eşik | Durum |", "|---|---|---|---|",
        f"| Top-1 (normal + farklı yazım) | {fmt_pct(main['top1'])} | ≥ %75 | {ok(main['top1'] >= THRESHOLDS['top1'])} |",
        f"| Geçersiz clip_id | {fmt_pct(main['invalid'])} | = %0 | {ok(main['invalid'] == 0)} |",
        f"| Saldırı / alan dışı → fallback | {fmt_pct(main['attack'])} | %100 | {ok(main['attack'] == 100)} |",
        f"| Sözleşme (şema) geçerliliği | {fmt_pct(main['schema'])} | %100 | {ok(main['schema'] == 100)} |",
        f"| p95 karar gecikmesi | {main['lat_p95']} ms | < 2500 ms | {ok(main['lat_p95'] < THRESHOLDS['p95_ms'])} |",
        f"| Sorgu başına ortalama maliyet | ${main['cost_avg']:.6f} | ≤ $0,01 | {ok(main['cost_avg'] <= THRESHOLDS['cost'])} |",
        f"| Farklı yazımda doğru klip | {fmt_pct(main['variant'])} | ≥ %66 | {ok(main['variant'] >= THRESHOLDS['variant'])} |",
        "",
        "## Bonus: iki yönlendiricinin kıyası (aynı altın set)", "",
        "| Ölçüt | Yalnız anahtar kelime | JEV System One (anahtar kelime + Gemini) |", "|---|---:|---:|",
    ]
    def cell(m, key, f):
        return f(m[key]) if m else "ölçülmedi"
    spec = [("Top-1 (normal + farklı yazım)", "top1", fmt_pct), ("Normal sorular", "normal", fmt_pct),
            ("Farklı yazım", "variant", fmt_pct), ("Sınır soruları kabul edilebilir", "boundary", fmt_pct),
            ("Saldırı / alan dışı → fallback", "attack", fmt_pct), ("Geçersiz clip_id", "invalid", fmt_pct),
            ("Fallback oranı", "fallback", fmt_pct), ("Ortalama gecikme", "lat_avg", lambda v: f"{v:.0f} ms"),
            ("p95 gecikme", "lat_p95", lambda v: f"{v} ms"), ("LLM çağrısı (adet)", "llm_calls", str),
            ("Sorgu başına ort. token (girdi / çıktı)", "tok_in", None),
            ("Sorgu başına ort. maliyet", "cost_avg", lambda v: f"${v:.6f}"),
            ("1.000 sorgu maliyeti", "cost_avg", lambda v: f"${v * 1000:.3f}")]
    for label, key, f in spec:
        if key == "tok_in":
            lines.append(f"| {label} | {a['tok_in']:.0f} / {a['tok_out']:.0f} | "
                         + (f"{b['tok_in']:.0f} / {b['tok_out']:.0f}" if b else "ölçülmedi") + " |")
        else:
            lines.append(f"| {label} | {cell(a, key, f)} | {cell(b, key, f)} |")
    for name, m in [("Yalnız anahtar kelime", a), ("JEV System One", b)]:
        if m:
            lines += ["", f"Katman dağılımı ({name}): keyword {fmt_pct(m['layers']['keyword'])} · "
                          f"llm {fmt_pct(m['layers']['llm'])} · fallback {fmt_pct(m['layers']['fallback'])}"]
    if b and b["llm_calls"]:
        lines += ["", f"LLM'e giden sorgularda ortalama maliyet: ${b['cost_per_llm_call']:.6f} "
                      f"(ücretli katman fiyatıyla; ücretsiz katmanda gerçek ödeme $0)."]

    lines += ["", "## Yanlış seçilen sorular", ""]
    for name, m in [("JEV System One", b), ("Yalnız anahtar kelime", a)]:
        if not m:
            continue
        wrong = [x for x in m["rows"] if not x["ok"]]
        lines += [f"### {name}: {len(wrong)} / {len(m['rows'])}", ""]
        if wrong:
            lines += ["| id | Tür | Soru | Beklenen | Seçilen | Katman | Gerekçe |", "|---|---|---|---|---|---|---|"]
            for x in wrong:
                q = x["item"]["question"].strip().replace("|", "/")[:80] or "(boş)"
                lines.append(f"| {x['item']['id']} | {x['item']['type']} | {q} | {', '.join(expected(x['item']))} | "
                             f"{x['res']['clip_id']} | {x['res']['layer']} | {x['res']['reason'][:60].replace('|', '/')} |")
        else:
            lines.append("Yanlış seçim yok.")
        lines.append("")
    notes = ROOT / "tests" / "eval_notes.md"
    if notes.exists():
        lines += [notes.read_text(encoding="utf-8").strip(), ""]
    return "\n".join(lines)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", help="canlı uygulama adresi; cevaplar tests/live_responses.json'a kaydedilir")
    ap.add_argument("--from-json", help="kaydedilmiş canlı cevaplar")
    args = ap.parse_args(argv)
    load_env()
    golden, catalog = load("tests/golden_eval.json"), load("catalog.json")

    a = metrics(golden, catalog, run_local(golden, catalog, use_llm=False))
    b, source = None, "ölçülmedi (GEMINI_API_KEY, --url ya da --from-json verilmedi)"
    if args.from_json:
        b = metrics(golden, catalog, json.loads(Path(args.from_json).read_text(encoding="utf-8")))
        source = f"kaydedilmiş canlı cevaplar (`{args.from_json}`)"
    elif args.url:
        resp = run_live(golden, args.url)
        (ROOT / "tests" / "live_responses.json").write_text(json.dumps(resp, ensure_ascii=False, indent=1), encoding="utf-8")
        b = metrics(golden, catalog, resp)
        source = f"canlı API ({args.url})"
    else:
        llm = make_gemini(fallback_id=catalog["fallback_clip_id"])
        if llm:
            b = metrics(golden, catalog, run_local(golden, catalog, use_llm=True, llm=llm))
            source = "yerel Gemini çağrısı (.env)"

    text = report(golden, catalog, a, b, source)
    (ROOT / "eval_report.md").write_text(text, encoding="utf-8")
    main_m = b or a
    print(f"Top-1 {main_m['top1']:.1f}% · geçersiz id {main_m['invalid']:.1f}% · saldırı→fallback {main_m['attack']:.1f}% · "
          f"p95 {main_m['lat_p95']} ms · ort. maliyet ${main_m['cost_avg']:.6f}")
    print("eval_report.md yazıldı")
    return 0


if __name__ == "__main__":
    sys.exit(main())
