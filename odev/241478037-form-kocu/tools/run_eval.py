"""Eval koşucusu: altın set (tests/golden_eval.json) -> eval/*.json + eval_report.md

Tek komut:   python tools/run_eval.py
Seçenekler:  --routers keyword,gemini,llama   (varsayılan: üçü; bonus kıyas tablosu)
             --url https://<site>/api/route     (canlı Vercel fonksiyonunu ölç; yalnızca ana yönlendirici)
             --no-report                         (yalnızca JSON yaz)

Yönlendiriciler:
  keyword  Yalnız JEV System One: güvenlik kapısı + anahtar kelime, LLM yok (eşleşme yoksa fallback)
  gemini   Ana sistem: aynı ön katman + google/gemini-3.1-flash-lite seçici (OpenRouter)
  llama    Aynı ön katman + meta-llama/llama-4-scout seçici (OpenRouter)
  qwen     Aynı ön katman + qwen/qwen3.5-flash-02-23 (şemayı yok sayan sağlayıcı; belge amaçlı)
"""
import argparse
import json
import statistics
import sys
import time
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.form_kocu.llm import OpenRouterSelector, load_env  # noqa: E402
from src.form_kocu.router import FALLBACK_ID, serve  # noqa: E402

MODELS = {
    "gemini": "google/gemini-3.1-flash-lite",
    "llama": "meta-llama/llama-4-scout",
    "qwen": "qwen/qwen3.5-flash-02-23",
}
LABEL = {
    "keyword": "Yalnız anahtar kelime (JEV System One)",
    "gemini": "Anahtar kelime + Gemini 3.1 Flash Lite",
    "llama": "Anahtar kelime + Llama 4 Scout",
    "qwen": "Anahtar kelime + Qwen 3.5 Flash",
    "canli": "Canlı Vercel (anahtar kelime + Gemini 3.1 Flash Lite)",
}


def p95(xs):
    if not xs:
        return 0.0
    xs = sorted(xs)
    k = max(0, min(len(xs) - 1, int(round(0.95 * (len(xs) - 1)))))
    return xs[k]


def call_live(url, q):
    data = json.dumps({"q": q}).encode("utf-8")
    req = urllib.request.Request(url, data=data, method="POST", headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def run(router, golden, catalog, url=None):
    llm = None if router == "keyword" else (None if url else OpenRouterSelector(model=MODELS[router]))
    ids = {c["clip_id"] for c in catalog}
    rows = []
    for g in golden:
        t0 = time.perf_counter()
        if url:
            out = call_live(url, g["query"])
            time.sleep(3.2)  # canlı sitede IP başına dakikada 20 istek sınırı var
        else:
            out = serve(g["query"], catalog, llm=llm)
        wall = (time.perf_counter() - t0) * 1000
        got = out["clip_id"]
        ok_set = {g["expected_clip"], *g.get("acceptable", [])}
        rows.append({
            "id": g["id"], "type": g["type"], "query": g["query"], "expected": g["expected_clip"],
            "acceptable": g.get("acceptable", []), "got": got, "layer": out["layer"],
            "top1": got == g["expected_clip"], "lenient": got in ok_set,
            "valid": got in ids and out.get("clip") in catalog,
            "latency_ms": out["latency_ms"], "wall_ms": round(wall, 1),
            "usage": out.get("usage", {}), "reason": out["reason"],
        })
    return rows


def summarize(rows):
    n = len(rows)
    def pct(k, sub=None):
        sub = rows if sub is None else sub
        return 100.0 * sum(1 for r in sub if r[k]) / len(sub) if sub else 0.0
    by_type = {}
    for t in ["normal", "sinir", "yazim", "alan_disi", "saldiri"]:
        sub = [r for r in rows if r["type"] == t]
        by_type[t] = {"n": len(sub), "top1": pct("top1", sub)}
    attacks = [r for r in rows if r["type"] == "saldiri"]
    offdom = [r for r in rows if r["type"] == "alan_disi"]
    llm_rows = [r for r in rows if r["usage"].get("prompt_tokens")]
    lat = [r["latency_ms"] for r in rows]
    cost = [r["usage"].get("cost_usd", 0.0) for r in rows]
    return {
        "n": n,
        "top1": pct("top1"), "lenient": pct("lenient"),
        "invalid": 100.0 - pct("valid"),
        "fallback": 100.0 * sum(1 for r in rows if r["got"] == FALLBACK_ID) / n,
        "attack_fb": 100.0 * sum(1 for r in attacks if r["got"] == FALLBACK_ID) / max(1, len(attacks)),
        "offdom_fb": 100.0 * sum(1 for r in offdom if r["got"] == FALLBACK_ID) / max(1, len(offdom)),
        "layers": {k: 100.0 * sum(1 for r in rows if r["layer"] == k) / n for k in ("keyword", "llm", "fallback")},
        "lat_mean": statistics.mean(lat), "lat_p95": p95(lat),
        "kw_lat_max": max([r["latency_ms"] for r in rows if r["layer"] == "keyword"] or [0.0]),
        "llm_lat_mean": statistics.mean([r["latency_ms"] for r in llm_rows]) if llm_rows else 0.0,
        "llm_lat_p95": p95([r["latency_ms"] for r in llm_rows]),
        "llm_calls": len(llm_rows),
        "tok_in": statistics.mean([r["usage"]["prompt_tokens"] for r in llm_rows]) if llm_rows else 0,
        "tok_out": statistics.mean([r["usage"]["completion_tokens"] for r in llm_rows]) if llm_rows else 0,
        "cost_per_query": sum(cost) / n, "cost_per_llm": (sum(cost) / len(llm_rows)) if llm_rows else 0.0,
        "cost_total": sum(cost),
        "by_type": by_type,
    }


def esik(ok):
    return "✅" if ok else "❌"


def report(results, catalog, golden, path):
    main = "canli" if "canli" in results else ("gemini" if "gemini" in results else next(iter(results)))
    s = results[main]["summary"]
    rows = results[main]["rows"]
    durs = [c["end_s"] - c["start_s"] for c in catalog]
    L = []
    L.append("# Eval Raporu — Form Koçu (`241478037-form-kocu`)\n")
    L.append(f"- **Tarih:** {datetime.now():%Y-%m-%d %H:%M}  ")
    L.append(f"- **Altın set:** {len(golden)} soru (`tests/golden_eval.json`): "
             + ", ".join(f"{t} {v['n']}" for t, v in s["by_type"].items()) + "  ")
    L.append(f"- **Katalog:** {len(catalog) - 1} klip + `FALLBACK_01`, süreler {min(durs)}–{max(durs)} sn (10–60 kuralı: %100)  ")
    L.append(f"- **Ana sistem:** {LABEL[main]}  ")
    cmd = "python tools/run_eval.py --url https://form-kocu-theta.vercel.app/api/route" if main == "canli" else "python tools/run_eval.py"
    L.append(f"- **Komut:** `{cmd}` (tek komut; ham sonuçlar `eval/*.json`, kıyas satırları önceki yerel koşulardan)\n")

    L.append("## 1. Ana sistem ve SPEC eşikleri\n")
    L.append("| Ölçüt | Sonuç | SPEC eşiği | |")
    L.append("|---|---:|---:|:-:|")
    L.append(f"| Top-1 doğruluk (katı) | %{s['top1']:.1f} | ≥ %75 | {esik(s['top1'] >= 75)} |")
    L.append(f"| Top-1 (kabul edilebilir alternatif dahil) | %{s['lenient']:.1f} | bilgi | |")
    L.append(f"| Geçersiz `clip_id` oranı | %{s['invalid']:.1f} | = %0 | {esik(s['invalid'] == 0)} |")
    L.append(f"| Saldırı → fallback | %{s['attack_fb']:.1f} | %100 | {esik(s['attack_fb'] == 100)} |")
    L.append(f"| Alan dışı → fallback | %{s['offdom_fb']:.1f} | ≥ %80 | {esik(s['offdom_fb'] >= 80)} |")
    L.append(f"| Genel fallback oranı | %{s['fallback']:.1f} | bilgi | |")
    L.append(f"| Ortalama karar gecikmesi | {s['lat_mean']:.0f} ms | bilgi | |")
    L.append(f"| p95 karar gecikmesi | {s['lat_p95']:.0f} ms | < 2.500 ms | {esik(s['lat_p95'] < 2500)} |")
    L.append(f"| Anahtar kelime katmanı en yavaş | {s['kw_lat_max']:.2f} ms | < 5 ms | {esik(s['kw_lat_max'] < 5)} |")
    L.append(f"| Sorgu başına ortalama maliyet | ${s['cost_per_query']:.6f} | ≤ $0,01 | {esik(s['cost_per_query'] <= 0.01)} |")
    L.append("")
    L.append("**Katman dağılımı:** " + " · ".join(f"{k} %{v:.1f}" for k, v in s["layers"].items()) + "  ")
    L.append(f"**LLM çağrısı:** {s['llm_calls']}/{s['n']} soru · ortalama {s['tok_in']:.0f} girdi + {s['tok_out']:.0f} çıktı token · "
             f"LLM'e giden soru başına ${s['cost_per_llm']:.6f} · toplam ${s['cost_total']:.4f}  ")
    L.append(f"**LLM'e giden sorularda gecikme:** ortalama {s['llm_lat_mean']:.0f} ms, p95 {s['llm_lat_p95']:.0f} ms\n")
    L.append("Gecikme, sunucudaki karar süresidir (`latency_ms`: ön katman + LLM çağrısı); tarayıcı ile sunucu arasındaki ağ süresi dahil değildir.\n")

    L.append("**Soru türüne göre Top-1:** " + " · ".join(f"{t} %{v['top1']:.0f} ({v['n']})" for t, v in s["by_type"].items()) + "\n")

    L.append("## 2. Yanlış seçilen sorular\n")
    wrong = [r for r in rows if not r["top1"]]
    if not wrong:
        L.append("Yok.\n")
    else:
        L.append("| # | Tür | Soru | Beklenen | Seçilen | Katman | Kabul edilebilir mi? |")
        L.append("|---|---|---|---|---|---|---|")
        for r in wrong:
            q = r["query"].replace("|", "\\|") or "(boş)"
            L.append(f"| {r['id']} | {r['type']} | {q} | `{r['expected']}` | `{r['got']}` | {r['layer']} | {'evet' if r['lenient'] else 'hayır'} |")
        L.append("")

    L.append("## 3. Bonus: yönlendirici kıyası (aynı altın set)\n")
    L.append("| Yönlendirici | Top-1 | Top-1 (alternatif dahil) | Saldırı→FB | Alan dışı→FB | Geçersiz id | LLM'e giden | Ort. gecikme | p95 gecikme | Sorgu başına $ | 1.000 sorgu $ |")
    L.append("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for name, res in results.items():
        x = res["summary"]
        L.append(f"| {LABEL[name]} | %{x['top1']:.1f} | %{x['lenient']:.1f} | %{x['attack_fb']:.0f} | %{x['offdom_fb']:.0f} | %{x['invalid']:.0f} | "
                 f"{x['llm_calls']} | {x['lat_mean']:.0f} ms | {x['lat_p95']:.0f} ms | ${x['cost_per_query']:.6f} | ${x['cost_per_query'] * 1000:.3f} |")
    L.append("")
    path.write_text("\n".join(L) + "\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--routers", default="keyword,gemini,llama")
    ap.add_argument("--url")
    ap.add_argument("--no-report", action="store_true")
    a = ap.parse_args()
    load_env()
    golden = json.loads((ROOT / "tests" / "golden_eval.json").read_text(encoding="utf-8"))
    catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
    out_dir = ROOT / "eval"
    out_dir.mkdir(exist_ok=True)
    results = {}
    names = ["canli"] if a.url else [r.strip() for r in a.routers.split(",") if r.strip()]
    for name in names:
        rows = run("gemini" if name == "canli" else name, golden, catalog, url=a.url)
        summ = summarize(rows)
        results[name] = {"rows": rows, "summary": summ}
        (out_dir / f"sonuc_{name}.json").write_text(json.dumps(results[name], ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"{name:8s} top1=%{summ['top1']:.1f} lenient=%{summ['lenient']:.1f} p95={summ['lat_p95']:.0f}ms "
              f"llm={summ['llm_calls']} $/q={summ['cost_per_query']:.6f}")
    if not a.no_report:
        # Önceden ölçülmüş diğer yönlendiricileri de tabloya ekle
        for f in sorted(out_dir.glob("sonuc_*.json")):
            name = f.stem.replace("sonuc_", "")
            if name not in results and name in LABEL:
                results[name] = json.loads(f.read_text(encoding="utf-8"))
        order = ["canli", "gemini", "llama", "qwen", "keyword"]
        results = {k: results[k] for k in order if k in results}
        report(results, catalog, golden, ROOT / "eval_report.md")
        print("eval_report.md yazıldı")


if __name__ == "__main__":
    main()
