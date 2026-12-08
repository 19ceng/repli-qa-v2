import json

import pytest

from src.catalog import FALLBACK_ID
from src.router import CONTRACT_KEYS

pytestmark = pytest.mark.xfail(strict=True, reason="TDD-red: HTTP katmanı (src/app.py) henüz yok")


def test_route_returns_contract():
    from src.app import App
    status, body = App(llm=None).handle_route(json.dumps({"query": "elime kaynar su döküldü"}).encode(), "1.1.1.1")
    assert status == 200 and set(body) == CONTRACT_KEYS and body["clip_id"] == "YANIK"


@pytest.mark.parametrize("raw,code", [(b"{bozuk", 400), (b'{"q": 1}', 400), (b"null", 400), (b"x" * 30000, 413)])
def test_bad_requests(raw, code):
    from src.app import App
    assert App(llm=None).handle_route(raw, "1.1.1.1")[0] == code


def test_rate_limit_per_ip():
    from src.app import App
    app = App(llm=None, rate_limit_per_min=2)
    body = json.dumps({"query": "bayıldı"}).encode()
    codes = [app.handle_route(body, "9.9.9.9")[0] for _ in range(3)]
    assert codes == [200, 200, 429] and app.handle_route(body, "8.8.8.8")[0] == 200


def test_daily_llm_budget_falls_back_without_calling_model():
    from src.app import App
    from tests.helpers import FakeLLM
    llm = FakeLLM({"clip_id": "BAYILMA", "confidence": 0.9, "reason": "r"})
    app = App(llm=llm, llm_daily_budget=1)
    q = lambda s: app.handle_route(json.dumps({"query": s}).encode(), "1.1.1.1")[1]  # noqa: E731
    assert q("dedem fenalaştı ne yapayım")["layer"] == "llm"
    second = q("komşum kötü oldu yardım edin")
    assert llm.calls == 1 and second["clip_id"] == FALLBACK_ID and "kota" in second["reason"]


def test_health_never_leaks_key():
    from src.app import App
    from tests.helpers import FakeLLM
    status, body = App(llm=FakeLLM({}), api_key_for_test="sk-or-v1-gizli").handle_health()
    assert status == 200 and body["llm"] is True and "gizli" not in json.dumps(body)
