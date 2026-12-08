"""Hedged selector: free Gemini first; if it is slow or fails, ask OpenRouter in parallel and take the first
valid answer. Gemini answering in time costs 0 $; the paid backup only runs when the free tier struggles.
"""

from __future__ import annotations

from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait

from src.llm import LLMError

_POOL = ThreadPoolExecutor(max_workers=8, thread_name_prefix="hedge")


class HedgedLLM:
    def __init__(self, primary, secondary, hedge_after_s: float = 1.0):
        self.primary, self.secondary, self.hedge_after_s = primary, secondary, hedge_after_s

    @property
    def model(self) -> str:
        return f"{getattr(self.primary, 'model', '?')} → {getattr(self.secondary, 'model', '?')}"

    def choose(self, query, catalog) -> dict:
        first = _POOL.submit(self._call, self.primary, query, catalog)
        done, _ = wait([first], timeout=self.hedge_after_s)
        if done and first.exception() is None:
            return first.result()
        errors = [str(first.exception())] if done else []
        pending = {_POOL.submit(self._call, self.secondary, query, catalog)}
        if not done:
            pending.add(first)
        while pending:  # the caller (Router) enforces the overall time budget
            finished, pending = wait(pending, return_when=FIRST_COMPLETED)
            for f in finished:
                if f.exception() is None:
                    return f.result()
                errors.append(str(f.exception()))
        raise LLMError("İki seçici de başarısız: " + " | ".join(errors))

    @staticmethod
    def _call(client, query, catalog) -> dict:
        choice = client.choose(query, catalog)
        choice.setdefault("model", getattr(client, "model", None))
        return choice
