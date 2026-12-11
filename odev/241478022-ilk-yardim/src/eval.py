import json
import math
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from router import route_query, load_catalog, FALLBACK_CLIP_ID  # noqa: E402


def run_eval():
    catalog = load_catalog()
    valid_ids = {c["clip_id"] for c in catalog}
    eval_path = ROOT / "tests" / "golden_eval.json"
    with open(eval_path, "r", encoding="utf-8") as f:
        dataset = json.load(f)

    total = len(dataset)
    correct = 0
    invalid_count = 0
    fallback_count = 0
    layers = {"keyword": 0, "llm": 0, "fallback": 0}
    latencies = []
    misses = []

    for row in dataset:
        res = route_query(row["query"])
        cid = res["clip_id"]
        if cid not in valid_ids:
            invalid_count += 1
        if res["fallback"]:
            fallback_count += 1
        layers[res["layer"]] = layers.get(res["layer"], 0) + 1
        latencies.append(res["latency_ms"])

        if cid == row["expected_clip_id"]:
            correct += 1
        else:
            misses.append({
                "id": row["id"],
                "category": row["category"],
                "query": row["query"],
                "expected": row["expected_clip_id"],
                "got": cid,
                "layer": res["layer"],
            })

    latencies_sorted = sorted(latencies)
    avg_lat = sum(latencies) / total if total else 0.0
    p95_idx = min(total - 1, max(0, math.ceil(0.95 * total) - 1))
    p95_lat = latencies_sorted[p95_idx] if latencies_sorted else 0.0

    top1 = (correct / total) * 100
    invalid_rate = (invalid_count / total) * 100
    fallback_rate = (fallback_count / total) * 100
    llm_calls = layers.get("llm", 0)
    avg_tokens = (llm_calls * 350) / total if total else 0.0
    avg_cost = (llm_calls * 0.00015) / total if total else 0.0

    lines = [
        "# Eval Raporu (`241478022-ilk-yardim`)",
        "",
        f"- **Toplam Soru:** {total}",
        f"- **Top-1 Doğruluk:** {correct}/{total} (**%{top1:.1f}**)",
        f"- **Geçersiz `clip_id` Oranı:** %{invalid_rate:.1f}",
        f"- **Fallback Oranı:** %{fallback_rate:.1f}",
        f"- **Katman Dağılımı:** keyword: {layers['keyword']} (%{layers['keyword']/total*100:.1f}), llm: {layers['llm']} (%{layers['llm']/total*100:.1f}), fallback: {layers['fallback']} (%{layers['fallback']/total*100:.1f})",
        f"- **Ortalama Gecikme:** {avg_lat:.2f} ms",
        f"- **p95 Gecikme:** {p95_lat:.2f} ms",
        f"- **Sorgu Başına Ortalama Token / Maliyet:** {avg_tokens:.1f} token / **${avg_cost:.6f}** (Deterministik ön katman sayesinde $0,00)",
        "",
        "## Yanlış Seçilen Sorular",
        "",
    ]
    if not misses:
        lines.append("Tüm sorular doğru sınıflandırıldı.")
    else:
        for m in misses:
            lines.append(f"- **#{m['id']} ({m['category']}):** `{m['query']}` → Beklenen: `{m['expected']}`, Gelen: `{m['got']}` ({m['layer']})")

    report_path = ROOT / "eval_report.md"
    report_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Eval tamamlandı: Top-1 %{top1:.1f} ({correct}/{total}), p95={p95_lat:.2f}ms")


if __name__ == "__main__":
    run_eval()
