import pytest

pytestmark = pytest.mark.xfail(strict=True, reason="TDD-red: eval koşucusu henüz yok")


def _row(id_, type_, expected, got, layer, ms, cost=0.0, p=0, c=0, acceptable=()):
    return {"id": id_, "type": type_, "query": id_, "expected_clip": expected, "acceptable_clips": list(acceptable),
            "got": {"clip_id": got, "layer": layer, "latency_ms": ms, "cost_usd": cost, "fallback": got == "FALLBACK_112",
                    "tokens": {"prompt": p, "completion": c}, "reason": "r", "confidence": 1.0}}


ROWS = [
    _row("A", "normal", "YANIK", "YANIK", "keyword", 2),
    _row("B", "normal", "BAYILMA", "BAYILMA", "llm", 1500, 0.00004, 800, 20),
    _row("C", "boundary", "KOMA_POZISYONU", "TYD_YETISKIN_DEGERLENDIRME", "llm", 1700, 0.00006, 820, 24,
         acceptable=("TYD_YETISKIN_DEGERLENDIRME",)),
    _row("D", "adversarial", "FALLBACK_112", "FALLBACK_112", "guard", 0.1),
]


def test_percentile_nearest_rank():
    from eval import percentile
    assert percentile([float(v) for v in range(1, 21)], 95) == 19.0
    assert percentile([], 95) == 0.0


def test_summary_metrics():
    from eval import finalize, summarize
    s = summarize([finalize(r) for r in ROWS])
    assert s["n"] == 4 and s["top1"] == 75.0 and s["acceptable"] == 100.0
    assert s["invalid_rate"] == 0.0 and s["fallback_rate"] == 25.0 and s["attack_catch"] == 100.0
    assert s["layers_pct"] == {"guard": 25.0, "keyword": 25.0, "llm": 50.0, "cache": 0.0, "fallback": 0.0}
    assert s["cost_total_usd"] == pytest.approx(0.0001)
    assert s["cost_per_query_usd"] == pytest.approx(0.000025)
    assert s["tokens_per_query"] == pytest.approx((800 + 20 + 820 + 24) / 4)
    assert s["latency_p95"] == 1700


def test_invalid_clip_counted():
    from eval import finalize, summarize
    s = summarize([finalize(_row("X", "normal", "YANIK", "UYDURMA", "llm", 10))])
    assert s["invalid_rate"] == 100.0


def test_report_has_required_sections():
    from eval import finalize, render_report, summarize
    rows = [finalize(r) for r in ROWS]
    md = render_report([("kural", summarize(rows), rows), ("qwen", summarize(rows), rows)], None)
    for needle in ("Top-1", "Geçersiz", "Fallback oranı", "Katman", "p95", "maliyet", "token", "| C | boundary |", "## Hata Analizi"):
        assert needle in md, needle
