import asyncio
from unittest.mock import AsyncMock

from eval import measure, metrics, passes, read_cases, render
from src.router import ModelReply, ProviderFailure, Router


def test_frozen_boundary_cases_reach_optional_model():
    model = AsyncMock(return_value=ModelReply('{"clip_id":"cizim-fallback","confidence":0.95}'))
    router = Router(model)
    cases = [case for case in read_cases(router.catalog) if case["category"] == "boundary"]

    async def run_cases():
        return [await router.resolve(case["question"]) for case in cases]

    runs = asyncio.run(run_cases())

    assert len(cases) == 6
    assert model.await_count == len(cases)
    assert all(run.attempted for run in runs)


def test_incomplete_hybrid_run_has_no_comparison_metrics():
    async def restricted(query, candidates):
        raise ProviderFailure(403)

    offline = Router()
    cases = read_cases(offline.catalog)
    result = asyncio.run(measure("Gemini", cases, Router(restricted), cost=lambda usage: 0.05))
    report, values = render([result], offline.catalog, cases)

    assert values[0][1] is None
    assert not result.complete
    assert len(result.rows) < len(cases)
    assert result.rows[-1].run.provider_error == "HTTP 403"
    assert result.rows[-1].billed is None
    assert "HTTP 403 nedeniyle" in report


def test_offline_eval_meets_fixed_spec_thresholds_without_token_cost():
    router = Router()
    result = asyncio.run(measure("Offline", read_cases(router.catalog), router))
    summary = metrics(result.rows, router.catalog)

    assert result.complete
    assert all(passes(summary).values())
    assert sum(summary["layers"].values()) == len(result.rows)
    assert summary["invalid"] == 0
    assert summary["input"] == summary["output"] == summary["mean_billed"] == 0
