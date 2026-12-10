"""FastAPI endpoints for catalog-only decisions and playback metadata."""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict

from gemini_decision import GeminiDecision
from router import Decision, Router


class RouteQuery(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    query: str


def create_app(router: Router | None = None):
    application = FastAPI(title="Drawing Repli")
    router = Router(GeminiDecision.from_env()) if router is None else router

    @application.post("/api/route", response_model=Decision)
    async def route(payload: RouteQuery):
        return await router.route(payload.query)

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
