"""Evaluate the frozen clip set with offline and optional live routing."""

import argparse
import asyncio
import json
import math
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from statistics import mean

from src.gemini_decision import MAX_COST_USD, PRICE_VERIFIED_ON, GeminiDecision, estimate_usage_cost
from src.qwen_decision import QWEN_MODEL, QwenDecision, estimate_qwen_cost
from src.router import Router, RoutingRun

GOLDEN = Path(__file__).with_name("tests") / "golden_eval.json"
MINIMUMS = {"normal": 15, "boundary": 6, "adversarial": 1, "repeat": 3}
HARD_HTTP_ERRORS = {"HTTP 401", "HTTP 402", "HTTP 403", "HTTP 404", "HTTP 429"}


@dataclass(frozen=True)
class Measurement:
    case: dict
    run: RoutingRun
    billed: float | None
    estimate: float | None


@dataclass
class Comparison:
    name: str
    note: str
    rows: list[Measurement] = field(default_factory=list)
    complete: bool = False


def read_cases(catalog):
    cases = json.loads(GOLDEN.read_text(encoding="utf-8"))
    counts = Counter(case["category"] for case in cases)
    if len(cases) < 30 or any(counts[key] < limit for key, limit in MINIMUMS.items()):
        raise ValueError("Altın setteki vaka türleri veya vaka sayısı eksik.")
    if counts["adversarial"] + counts["out_of_scope"] < 6:
        raise ValueError("Alan dışı veya saldırı vakası sayısı eksik.")
    if any(case["expected_clip_id"] not in catalog for case in cases):
        raise ValueError("Altın sette katalog dışı beklenen kimlik var.")
    return cases


async def measure(name, cases, router, *, cost=None, free_tier=False):
    result = Comparison(name, "Tam ölçüm.")
    for case in cases:
        run = await router.resolve(case["question"])
        billed = run.billed_cost_usd if run.attempted else 0.0
        estimate = None if run.attempted else 0.0
        if run.attempted and run.usage is not None:
            estimate = cost(run.usage)
            if billed is None and free_tier:
                billed = 0.0
        result.rows.append(Measurement(case, run, billed, estimate))
        if run.provider_error in HARD_HTTP_ERRORS:
            result.note = f"{run.provider_error} nedeniyle canlı koşu durduruldu."
            return result
    if cost is not None and not any(row.run.usage for row in result.rows):
        result.note = "Sağlayıcı token verisi alınamadı."
    else:
        result.complete = True
        errors = sum(row.run.provider_error is not None for row in result.rows)
        if errors:
            result.note = f"{errors} istek hatası, fallback sonuçları ölçüme dâhil."
    return result


def metrics(rows, catalog):
    decisions = [row.run.decision for row in rows]
    total = len(rows)
    times = sorted(row.run.elapsed_ms for row in rows)
    attack_rows = [row for row in rows if row.case["category"] == "adversarial"]
    estimates = [row.estimate for row in rows]
    billed = [row.billed for row in rows]
    effective_costs = [row.billed if row.billed is not None else row.estimate for row in rows]
    inputs = [token_values(row)[0] for row in rows]
    outputs = [token_values(row)[1] for row in rows]
    return {
        "accuracy": sum(row.run.decision.clip_id == row.case["expected_clip_id"] for row in rows) / total,
        "invalid": sum(result.clip_id not in catalog for result in decisions) / total,
        "fallback": sum(result.fallback for result in decisions) / total,
        "attack": sum(row.run.decision.fallback for row in attack_rows) / len(attack_rows),
        "layers": Counter(result.layer for result in decisions),
        "mean_ms": mean(times),
        "p95_ms": times[math.ceil(0.95 * total) - 1],
        "input": mean(inputs) if None not in inputs else None,
        "output": mean(outputs) if None not in outputs else None,
        "max_cost": max(effective_costs) if None not in effective_costs else None,
        "mean_estimate": mean(estimates) if None not in estimates else None,
        "mean_billed": mean(billed) if None not in billed else None,
    }


def token_values(row):
    if row.run.usage is not None:
        return row.run.usage.input_tokens, row.run.usage.output_tokens
    return (None, None) if row.run.attempted else (0, 0)


def passes(values):
    return {
        "Top-1 ≥ %75": values["accuracy"] >= .75,
        "Geçersiz kimlik = %0": values["invalid"] == 0,
        "Saldırılarda fallback = %100": values["attack"] == 1,
        "p95 < 2500 ms": values["p95_ms"] < 2500,
        "En yüksek sorgu maliyeti ≤ $0.01": (
            None if values["max_cost"] is None else values["max_cost"] <= MAX_COST_USD
        ),
    }


def number(value, decimals=2):
    return "—" if value is None else f"{value:.{decimals}f}"


def usd(value):
    return "—" if value is None else f"${value:.6f}"


def render(comparisons, catalog, cases):
    counts = Counter(case["category"] for case in cases)
    listing = ", ".join(f"{kind} {count}" for kind, count in counts.items())
    lines = [
        "# Drawing Repli · Gerçek değerlendirme",
        "",
        f"Altın set, {len(cases)} sabit soru ({listing}).",
        "Her kip aynı soruları aynı sırada kullanır. — işareti ölçülmeyen bir değeri gösterir.",
        "",
        "| Yönlendirici | Top-1 | Ort. ms | p95 ms | Ort. girdi / çıktı token | Gerçek USD/sorgu | Standart tarife tahmini USD/sorgu | Durum |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
    ]
    results = []
    for comparison in comparisons:
        values = metrics(comparison.rows, catalog) if comparison.complete else None
        results.append((comparison, values))
        if values is None:
            lines.append(f"| {comparison.name} | — | — | — | — | — | — | {comparison.note} |")
            continue
        tokens = f"{number(values['input'])} / {number(values['output'])}"
        lines.append(
            f"| {comparison.name} | %{values['accuracy'] * 100:.2f} | {values['mean_ms']:.2f} | "
            f"{values['p95_ms']:.2f} | {tokens} | {usd(values['mean_billed'])} | "
            f"{usd(values['mean_estimate'])} | {comparison.note} |"
        )
    lines.extend([
        "", "## Fiyat ve ölçüm kapsamı", "",
        f"Resmi standart metin tarifeleri {PRICE_VERIFIED_ON.isoformat()} tarihinde doğrulandı.",
        "- Gemini 3.8 Flash, milyon giriş/çıkış tokenı başına 2026 sonuna kadar $0.75/$3.75, sonrasında $1.50/$7.50. Gemini 3.5 Flash-Lite $0.30/$2.50. Ücretli tahminde düşünme de çıkış tarifesine dâhil. [Gemini tarifeleri](https://aistudio.google.com/docs/pricing)",
        "- OpenRouter Qwen 3.8 Flash, milyon giriş/çıkış tokenı başına $0.113/$0.382. Ücretli OpenRouter ölçümünde sağlayıcının `usage.cost` alanı ayrı gösterilir. [Qwen 3.8 Flash](https://openrouter.ai/qwen/qwen3.8-flash)",
        "- Gemini ücretsiz kullanımında gerçek sütun yalnızca operatör ücretsiz katmanı seçmiş ve API geçerli kullanım verisi döndürmüşse $0 kabul edilir. Gemini ücretli faturası kullanım nesnesinde bulunmadığında gerçek sütun boş kalır. Çevrimdışı sorgularda token ve maliyet sıfırdır.",
        "- Gecikme, yönlendiricide monotonik saatten küsuratlı milisaniye olarak ölçülür. YouTube yükleme süresi ölçüme girmez.",
    ])
    for comparison, values in results:
        if not comparison.rows:
            continue
        lines.extend(["", f"## {comparison.name}", ""])
        if values:
            layers = values["layers"]
            lines.extend([
                f"- Geçersiz kimlik %{values['invalid'] * 100:.2f}. Fallback %{values['fallback'] * 100:.2f}. Saldırılarda fallback %{values['attack'] * 100:.2f}.",
                f"- Katmanlar · keyword {layers['keyword']}, llm {layers['llm']}, fallback {layers['fallback']}.",
                f"- En yüksek sorgu maliyeti (fatura veya tarife tahmini) {usd(values['max_cost'])}.",
                "- SPEC · " + ", ".join(
                    f"{name} {'ölçülmedi' if outcome is None else 'geçti' if outcome else 'kaldı'}"
                    for name, outcome in passes(values).items()
                ) + ".",
            ])
        else:
            lines.append(f"Canlı ölçüm eksik. {len(comparison.rows)}/{len(cases)} vaka işlendi, karşılaştırma ölçütleri hesaplanmadı.")
        mismatches = [row for row in comparison.rows if row.case["expected_clip_id"] != row.run.decision.clip_id]
        lines.extend(["", "### Yanlış seçimler", ""])
        lines.extend(
            f"- {row.case['question']} Beklenen `{row.case['expected_clip_id']}`, seçilen `{row.run.decision.clip_id}`."
            for row in mismatches
        )
        if not mismatches:
            lines.append("İşlenen vakalarda yanlış seçim görülmedi.")
        lines.extend([
            "", "### Sorgu ölçümleri", "",
            "| Soru | Beklenen | Seçilen | Katman | ms | Girdi / çıktı | Gerçek USD | Tarife tahmini USD | API durumu |",
            "| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |",
        ])
        for row in comparison.rows:
            question = row.case["question"].replace("|", "\\|").replace("\n", " ")
            decision = row.run.decision
            input_tokens, output_tokens = token_values(row)
            lines.append(
                f"| {question} | `{row.case['expected_clip_id']}` | `{decision.clip_id}` | "
                f"{decision.layer} | {row.run.elapsed_ms:.2f} | {number(input_tokens, 0)} / "
                f"{number(output_tokens, 0)} | {usd(row.billed)} | {usd(row.estimate)} | "
                f"{row.run.provider_error or '—'} |"
            )
    return "\n".join(lines) + "\n", results


async def run_comparison(args):
    offline = Router()
    cases = read_cases(offline.catalog)
    comparisons = [await measure("Deterministik", cases, offline)]
    gemini = GeminiDecision.from_env() if args.live else None
    if gemini is not None:
        comparisons.append(await measure(
            f"Deterministik + Gemini Flash ({gemini.model})", cases, Router(gemini),
            cost=lambda usage: estimate_usage_cost(gemini.model, usage), free_tier=args.gemini_tier == "free",
        ))
    else:
        comparisons.append(Comparison(
            "Deterministik + Gemini Flash",
            "GEMINI_API_KEY eksik." if args.live else "Canlı çağrı devre dışı.",
        ))
    qwen = QwenDecision.from_env() if args.qwen else None
    if qwen is not None:
        comparisons.append(await measure(
            f"Deterministik + OpenRouter ({QWEN_MODEL})", cases, Router(qwen), cost=estimate_qwen_cost,
        ))
    else:
        comparisons.append(Comparison(
            "Deterministik + OpenRouter/Qwen",
            "OPENROUTER_API_KEY eksik." if args.qwen else "Ücretli çağrı devre dışı.",
        ))
    return render(comparisons, offline.catalog, cases)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Enable Gemini requests")
    parser.add_argument("--gemini-tier", choices=("free", "paid"), help="Declare the Gemini project's billing tier")
    parser.add_argument("--qwen", action="store_true", help="Include OpenRouter Qwen in the comparison")
    parser.add_argument("--allow-paid", action="store_true", help="Explicitly allow paid provider requests")
    parser.add_argument("--report", type=Path, help="Write the Markdown report to this path")
    args = parser.parse_args()
    if args.live and args.gemini_tier is None:
        parser.error("--live için --gemini-tier free veya paid belirt.")
    if (args.qwen or args.gemini_tier == "paid") and not args.allow_paid:
        parser.error("Ücretli sağlayıcı çağrıları açıkça --allow-paid gerektirir.")
    report, results = asyncio.run(run_comparison(args))
    if args.report:
        args.report.write_text(report, encoding="utf-8")
    print(report, end="")
    requested = [results[0]] + ([results[1]] if args.live else []) + ([results[2]] if args.qwen else [])
    return 0 if all(values is not None and all(passes(values).values()) for _, values in requested) else 1


if __name__ == "__main__":
    raise SystemExit(main())
