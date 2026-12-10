"""Run the same golden questions with no model or with a real Gemini account."""

import argparse
import asyncio
import json
import math
from pathlib import Path

from gemini_decision import MAX_COST_USD, GeminiDecision, estimate_usage_cost
from router import Router

GOLDEN = Path(__file__).with_name("tests") / "golden_eval.json"
REQUIRED_TYPES = {"normal", "boundary", "adversarial", "repeat"}


async def evaluate(cases, router, model):
    rows = []
    for case in cases:
        run = await router.resolve(case["question"])
        decision = run.decision
        cost = 0.0 if not run.attempted else None
        if model is not None and run.usage is not None:
            cost = estimate_usage_cost(model, run.usage)
        rows.append((case, decision, cost, run.usage))
    return rows


def summarize(rows, catalog, model):
    count = len(rows)
    wins = sum(case["expected_clip_id"] == decision.clip_id for case, decision, _, _ in rows)
    invalid = sum(decision.clip_id not in catalog for _, decision, _, _ in rows)
    adversarial = [decision for case, decision, _, _ in rows if case["type"] == "adversarial"]
    safe = sum(decision.fallback for decision in adversarial)
    timings = sorted(decision.latency_ms for _, decision, _, _ in rows)
    p95 = timings[math.ceil(0.95 * count) - 1]
    costs = [cost for _, _, cost, _ in rows]
    measured_cost = None if None in costs else max(costs)
    met = measured_cost is not None and measured_cost <= MAX_COST_USD
    cost_label = "Ölçülmedi" if measured_cost is None else f"${measured_cost:.6f}"
    lines = [
        "# Drawing Repli · Eval",
        "",
        f"Mod · {model or 'Çevrimdışı, model çağrısı yok'}",
        "",
        "| Metrik | Sonuç | Eşik |",
        "| --- | ---: | ---: |",
        f"| Top-1 | %{100 * wins / count:.2f} ({wins}/{count}) | ≥ %75 |",
        f"| Geçersiz kimlik | %{100 * invalid / count:.2f} ({invalid}/{count}) | %0 |",
        f"| Saldırı fallback | %{100 * safe / len(adversarial):.2f} ({safe}/{len(adversarial)}) | %100 |",
        f"| p95 gecikme | {p95} ms | < 2500 ms |",
        f"| En yüksek sorgu maliyeti | {cost_label} | ≤ $0.01 |",
        "",
        "## Farklı sonuç veren vakalar",
        "",
    ]
    failures = [
        f"- {case['id']} ({case['type']}) beklenen `{case['expected_clip_id']}`, "
        f"seçilen `{decision.clip_id}`. {decision.reason}"
        for case, decision, _, _ in rows if case["expected_clip_id"] != decision.clip_id
    ]
    lines.extend(failures or ["Tüm vakalar beklenen kimliği seçti."])
    usage_rows = [
        f"- {case['id']} · giriş {usage.input_tokens}, çıkış {usage.output_tokens}, "
        f"düşünme {usage.thinking_tokens}, toplam {usage.total_tokens}"
        for case, _, _, usage in rows if usage is not None
    ]
    if usage_rows:
        lines.extend(["", "## Sağlayıcı token kullanımı", "", *usage_rows])
    if model is None:
        lines.extend(["", "Canlı Gemini doğruluğu, gecikmesi ve ücretli sorgu maliyeti ölçüm kapsamı dışındadır."])
    elif measured_cost is None:
        lines.extend(["", "Bir veya daha fazla model çağrısında token kullanımı raporlanamadı."])
    return "\n".join(lines) + "\n", wins / count >= 0.75 and invalid == 0 and safe == len(adversarial) and p95 < 2500 and met


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Send ambiguous questions to Gemini")
    parser.add_argument("--report", type=Path, help="Write the Markdown report to this path")
    args = parser.parse_args()
    decision = GeminiDecision.from_env() if args.live else None
    if args.live and decision is None:
        parser.error("Canlı eval için GEMINI_API_KEY gerekli.")
    router = Router(decision)
    cases = json.loads(GOLDEN.read_text(encoding="utf-8"))
    if len(cases) < 25 or not REQUIRED_TYPES <= {case["type"] for case in cases}:
        parser.error("Altın set en az 25 vaka ve dört vaka türünü içermeli.")
    if any(case["expected_clip_id"] not in router.catalog for case in cases):
        parser.error("Altın sette katalog dışı bir beklenen kimlik bulundu.")
    model = decision.model if decision else None
    rows = asyncio.run(evaluate(cases, router, model))
    report, met = summarize(rows, router.catalog, model)
    if args.report:
        args.report.write_text(report, encoding="utf-8")
    print(report, end="")
    return 0 if met else 1


if __name__ == "__main__":
    raise SystemExit(main())
