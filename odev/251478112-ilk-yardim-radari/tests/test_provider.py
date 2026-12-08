import pytest

KEYS = ("OPENROUTER_API_KEY", "GEMINI_API_KEY", "LLM_PROVIDER", "GEMINI_MODEL", "OPENROUTER_MODEL")


@pytest.fixture
def env(tmp_path, monkeypatch):
    for k in KEYS:
        monkeypatch.delenv(k, raising=False)

    def write(text):
        p = tmp_path / ".env"
        p.write_text(text, encoding="utf-8")
        from src.config import get_settings
        return get_settings(p)
    return write


def test_gemini_alone_when_only_its_key_exists(env):
    from src.app import make_llm
    from src.gemini import GeminiClient
    llm = make_llm(env("GEMINI_API_KEY=AIza-x\nGEMINI_MODEL=gm\n"))
    assert isinstance(llm, GeminiClient) and llm.model == "gm"


def test_both_keys_mean_gemini_hedged_by_openrouter(env):
    from src.app import make_llm
    from src.gemini import GeminiClient
    from src.hedge import HedgedLLM
    from src.llm import OpenRouterClient
    llm = make_llm(env("GEMINI_API_KEY=AIza-x\nOPENROUTER_API_KEY=sk-or-v1-x\n"))
    assert isinstance(llm, HedgedLLM)
    assert isinstance(llm.primary, GeminiClient) and isinstance(llm.secondary, OpenRouterClient)


def test_openrouter_when_chosen_or_only_key(env):
    from src.app import make_llm
    from src.llm import OpenRouterClient
    assert isinstance(make_llm(env("OPENROUTER_API_KEY=sk-or-v1-x\n")), OpenRouterClient)
    assert isinstance(make_llm(env("GEMINI_API_KEY=a\nOPENROUTER_API_KEY=b\nLLM_PROVIDER=openrouter\n")), OpenRouterClient)


def test_no_key_means_rules_only(env):
    from src.app import make_llm
    assert make_llm(env("")) is None


@pytest.mark.xfail(strict=True, reason="TDD-red: yedeğin devreye girme süresi ayarlanamıyor")
def test_hedge_delay_is_configurable_and_short_by_default(env):
    from src.app import make_llm
    both = "GEMINI_API_KEY=a\nOPENROUTER_API_KEY=b\n"
    assert make_llm(env(both)).hedge_after_s == pytest.approx(0.6)   # Gemini 0.6 s + Qwen ~1.6 s < 2.5 s budget
    assert make_llm(env(both + "HEDGE_AFTER_MS=300\n")).hedge_after_s == pytest.approx(0.3)
