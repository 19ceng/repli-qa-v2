"""FastAPI endpoints for the drawing desk and catalog-only playback."""

import json
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict

from src.gemini_decision import GeminiDecision
from src.router import Decision, Router

WEB_ROOT = Path(__file__).with_name("web")
GOLDEN_SET = Path(__file__).with_name("tests") / "golden_eval.json"
PAGE_HEADERS = {
    "Content-Security-Policy": (
        "default-src 'self'; script-src 'self' https://www.youtube.com https://s.ytimg.com; "
        "frame-src https://www.youtube.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    ),
    "Referrer-Policy": "strict-origin-when-cross-origin",
}


class RouteQuery(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    query: str


def create_app(router: Router | None = None):
    application = FastAPI(title="Drawing Repli")
    if router is None:
        decide = GeminiDecision.from_env() if os.environ.get("DRAWING_REPLI_ENABLE_GEMINI") == "1" else None
        router = Router(decide)

    application.mount("/assets", StaticFiles(directory=WEB_ROOT / "assets"), name="assets")

    @application.get("/", include_in_schema=False)
    def drawing_desk():
        return FileResponse(WEB_ROOT / "index.html", headers=PAGE_HEADERS)

    @application.post("/api/route", response_model=Decision)
    async def route(payload: RouteQuery):
        return await router.route(payload.query)

    @application.get("/api/examples", response_model=list[str])
    def get_examples():
        entries = json.loads(GOLDEN_SET.read_text(encoding="utf-8"))
        return [entry["question"] for entry in entries]

    @application.get("/api/catalog")
    def get_catalog():
        return list(router.catalog.values())

    @application.get("/api/catalog/{clip_id}")
    def get_clip(clip_id: str):
        if clip_id not in router.catalog:
            raise HTTPException(status_code=404, detail="Klip katalogda bulunamadı.")
        return router.catalog[clip_id]

    return application


app = create_app()
