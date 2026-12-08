"""Shared test doubles: a tiny catalog and a fake LLM selector (no network)."""

from src.catalog import FALLBACK_ID, Clip


def clip(clip_id: str, category: str, tags: tuple[str, ...], start: int = 10, end: int = 40) -> Clip:
    return Clip(clip_id=clip_id, category=category, title=f"{clip_id} başlığı",
                source_url=f"https://www.youtube.com/watch?v={clip_id.lower()}", video_id=clip_id.lower(),
                channel="Test Kanalı", start_s=start, end_s=end, transcript="klipte söylenen metin",
                tags=tags, verified=True)


def small_catalog() -> dict[str, Clip]:
    items = [
        clip("TIKANMA_YETISKIN", "tikanma", ("boğulma", "tıkanma", "heimlich", "nefes alamıyor")),
        clip("YANIK", "yanik", ("yanık", "haşlandı", "kaynar su")),
        clip("BAYILMA", "bilinc", ("bayıldı", "bayılma", "baygın")),
        clip(FALLBACK_ID, "fallback", ("112",)),
    ]
    return {c.clip_id: c for c in items}


class FakeLLM:
    model = "fake/selector"

    def __init__(self, reply=None, error=None):
        self.reply, self.error, self.calls = reply, error, 0

    def choose(self, query, catalog):
        self.calls += 1
        if self.error:
            raise self.error
        return dict(self.reply)
