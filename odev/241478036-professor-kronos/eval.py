import json
import math
import os
from collections import Counter
from pathlib import Path
from statistics import mean

from dotenv import load_dotenv

from router import CLIPS, normalize, route

ROOT = Path(__file__).resolve().parent
SIMULATED = {
    normalize("Çekim, dışarıya ışık kaçması?"): "UZ01",
    normalize("Bennu, iç sisteme doğru yavaş göç?"): "UZ12",
    normalize("Webb ve olay ufku, teleskobun açılış fotoğrafları?"): "UZ28",
}


def simulated_model(question, candidates):
    chosen = SIMULATED.get(normalize(question))
    return {"clip_id": chosen, "confidence": .87}


def measure(cases, model=None):
    rows = []
    for case in cases:
        usage = {}
        result = route(case["query"], usage=usage) if model is None else route(
            case["query"], model, usage=usage
        )
        rows.append((case, result, usage))
    return rows


def report_mode(title, rows, accounting):
    total = len(rows)
    bad = [(case, result) for case, result, _ in rows
           if case["expected_clip"] != result["clip_id"]]
    layers = Counter(result["layer"] for _, result, _ in rows)
    latencies = sorted(result["latency_ms"] for _, result, _ in rows)
    invalid = sum(result["clip_id"] not in CLIPS for _, result, _ in rows)
    adversarial = [result["fallback"] for case, result, _ in rows if case["type"] == "adversarial"]
    score = total - len(bad)
    lines = [
        f"## {title}", "",
        f"- Top-1 **%{score / total * 100:.1f}** ({score}/{total})",
        f"- Geçersiz kimlik **%{invalid / total * 100:.1f}** ({invalid}/{total})",
        f"- Fallback **%{layers['fallback'] / total * 100:.1f}** ({layers['fallback']}/{total})",
        f"- Adversarial fallback **{sum(adversarial)}/{len(adversarial)}**",
        "- Katmanlar " + ", ".join(f"{layer} {layers[layer]}" for layer in ("rules", "llm", "fallback")),
        f"- Ortalama **{mean(latencies):.3f} ms**, p95 **{latencies[math.ceil(.95 * total) - 1]:.3f} ms**",
    ]
    if accounting == "live":
        for key, unit in (("total_tokens", "token"), ("cost", "USD")):
            observed = [usage[key] for _, _, usage in rows if type(usage.get(key)) in (int, float)]
            if observed:
                lines.append(f"- Sorgu başına raporlanan {unit} **{sum(observed) / total:.6f}** "
                             f"({len(observed)} sağlayıcı kaydı, kayıt dışı çağrılar ölçülemedi)")
            else:
                lines.append(f"- Sorgu başına {unit} ölçülemedi. Sağlayıcı kullanım verisi dönmedi.")
    elif accounting == "simulated":
        lines.append("- Sorgu başına token ve USD ölçülmedi. Model çıktıları sabit fixture.")
    else:
        lines.append("- Sorgu başına 0 model token'ı ve 0 USD. Sağlayıcı çağrısı yapılmadı.")
    lines += ["", "### Yanlış seçimler", ""]
    lines += [f"- {case['id']} {case['type']}: beklenen `{case['expected_clip']}`, "
              f"dönen `{result['clip_id']}`. {result['reason']}" for case, result in bad]
    if not bad:
        lines.append("Etiket uyuşmazlığı yok.")
    return "\n".join(lines)


def main():
    load_dotenv(ROOT / ".env")
    cases = json.loads((ROOT / "tests/golden_eval.json").read_text(encoding="utf-8"))
    counts = Counter(case["type"] for case in cases)
    if any(counts[key] < minimum for key, minimum in
           {"normal": 12, "boundary": 5, "adversarial": 5, "repeat": 3}.items()):
        raise ValueError("Altın sette vaka dağılımı yetersiz.")
    for case in cases:
        if case["expected_clip"] not in CLIPS:
            raise ValueError(f"Katalog dışı beklenti: {case['id']}")
    local = measure(cases, lambda *_: None)
    modes = [
        f"# Profesör Kronos — Ödev 9 eval raporu\n\n{len(cases)} vaka. p95 en yakın üst sıra ile hesaplandı.",
        report_mode("Anahtarsız kurallar ve fallback", local, "local"),
        report_mode("Sabit model yanıtlarıyla simülasyon", measure(cases, simulated_model), "simulated"),
    ]
    if os.getenv("OPENROUTER_API_KEY", "").strip():
        modes.append(report_mode("Canlı OpenRouter", measure(cases), "live"))
    else:
        modes.append("## Canlı OpenRouter\n\nAnahtar yapılandırılmadı. Canlı doğruluk, gecikme, token ve USD ölçülmedi.")
    report = "\n\n".join(modes) + "\n"
    (ROOT / "eval_report.md").write_text(report, encoding="utf-8", newline="\n")
    print(report)
    correct = sum(case["expected_clip"] == result["clip_id"] for case, result, _ in local)
    violations = any(result["clip_id"] not in CLIPS or
                     (case["type"] == "adversarial" and not result["fallback"])
                     for case, result, _ in local)
    return int(violations or correct / len(cases) < .8)


if __name__ == "__main__":
    raise SystemExit(main())
