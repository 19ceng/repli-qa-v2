"""JEV System One decision engine: picks a clip_id from the catalog, never generates content."""

from __future__ import annotations

from src.catalog import Clip


class Router:
    def __init__(self, catalog: dict[str, Clip], llm=None, timeout_ms: int = 2500):
        self.catalog = catalog
        self.llm = llm
        self.timeout_ms = timeout_ms

    def route(self, query) -> dict:
        raise NotImplementedError
