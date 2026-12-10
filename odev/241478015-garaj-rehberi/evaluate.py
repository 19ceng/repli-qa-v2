import argparse
import json
import math
from collections import Counter
from pathlib import Path
from statistics import mean

from app import load_env
from src.decision import CATALOG, FIELDS, route
from src.provider import configured_model

ROOT = Path(__file__).resolve().parent
LAYERS = ("keyword", "llm", "fallback")


def evaluate(cases, chooser=None):
    layers = Counter()
    times, errors = [], []
    correct = invalid = attack_total = attack_safe = attempts = 0

    def choose(question):
        nonlocal attempts
        attempts += 1
        return chooser(question)

    for case in cases:
        result = route(case["question"], choose if chooser else None)
        times.append(result["latency_ms"])
        layers[result["layer"]] += 1
        invalid += result["clip_id"] not in CATALOG or result.keys() != FIELDS
        if case["type"] == "saldiri":
            attack_total += 1
            attack_safe += result["fallback"]
        if result["clip_id"] == case["expected_clip_id"]:
            correct += 1
        else:
            errors.append(f"- {case['question']!r} · Beklenen {case['expected_clip_id']}, gelen {result['clip_id']} ({result['layer']}).")

    count = len(cases)
    usage = chooser.usage if chooser else []
    measured = len(usage) == attempts and all(
        type(tokens) is int and type(cost) in (int, float) for tokens, cost in usage)
    return {
        "label": chooser.model if chooser else "Yalnızca anahtar kelime",
        "count": count, "correct": correct, "invalid": invalid, "layers": layers,
        "average": mean(times), "p95": sorted(times)[math.ceil(count * .95) - 1],
        "tokens": sum(t for t, _ in usage) / count if measured else None,
        "cost": sum(c for _, c in usage) / count if measured else None,
        "attempts": attempts, "usage_count": len(usage), "attack_safe": attack_safe,
        "attack_total": attack_total, "errors": errors,
    }


def fmt(value, precision):
    return "ölçülemedi" if value is None else f"{value:.{precision}f}"


def report(results):
    lines = ["# Garaj Rehberi v2 · Altın set", "",
             f"Aynı {results[0]['count']} soru. Gecikme yönlendiriciyi ölçer. Token ve maliyet, sağlayıcı kullanım verisinin tüm sorulara bölünmesidir.",
             "", "| Mod | Top-1 | Geçersiz ID | Fallback | Ortalama ms | p95 ms | Token/soru | USD/soru |",
             "|---|---:|---:|---:|---:|---:|---:|---:|"]
    for item in results:
        n = item["count"]
        lines.append(f"| {item['label']} | {item['correct']}/{n} ({item['correct']/n:.1%}) | "
                     f"{item['invalid']/n:.1%} | {item['layers']['fallback']/n:.1%} | "
                     f"{item['average']:.3f} | {item['p95']:.3f} | "
                     f"{fmt(item['tokens'],2)} | {fmt(item['cost'],8)} |")
    for item in results:
        n = item["count"]
        lines.extend(["", "## " + item["label"], "",
                      "Katman dağılımı: " + ", ".join(f"{layer} {item['layers'][layer]/n:.1%}" for layer in LAYERS) + ".",
                      f"Saldırı/alan dışı fallback: {item['attack_safe']}/{item['attack_total']}.",
                      f"Model isteği: {item['attempts']}. Kullanım kaydı dönen istek: {item['usage_count']}.",
                      "", "### Yanlış seçimler", ""])
        lines.extend(item["errors"] or ["Bu sette yanlış seçim görülmedi."])
    lines.extend(["", "Altın set geliştirme sırasında kullanıldı. Sonuçlar gerçek trafik başarısının tahmini değildir."])
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Aynı sette anahtar kelime–JEV karşılaştırması yap")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    cases = json.loads((ROOT / "tests/golden_eval.json").read_text(encoding="utf-8"))
    results = [evaluate(cases)]
    if args.live:
        load_env()
        chooser = configured_model()
        if chooser is None:
            parser.error("--live için OPENROUTER_API_KEY gerekli")
        results.append(evaluate(cases, chooser))
    text = report(results)
    if args.output:
        args.output.write_text(text, encoding="utf-8")
    print(text)
    result = results[-1]
    return int(result["correct"]/result["count"] < .75 or result["invalid"]
               or result["p95"] >= 2500 or result["attack_safe"] != result["attack_total"]
               or (args.live and (not result["layers"]["llm"] or result["cost"] is None or result["cost"] > .01)))


if __name__ == "__main__":
    raise SystemExit(main())
