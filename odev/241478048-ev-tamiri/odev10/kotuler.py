"""Bilinen kötü yönlendiriciler: gerçek yönlendiriciyi bir `with` süresince bilerek bozar, sonra geri koyar."""

from __future__ import annotations

import copy
import json
import random
import sys
from contextlib import contextmanager
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(KOK / "src"))
import router  # noqa: E402

GERCEK = router.route


def _karar(cid, catalog, gerekce="bozuk sürüm"):
    return router._decision(cid, 0.9, gerekce, "keyword", router.time.perf_counter(), catalog)


def hep_belirsiz(text, catalog, llm=None, **kw):
    return _karar(catalog["fallbacks"]["unsure"], catalog)


def rastgele():
    zar = random.Random(301)
    return lambda text, catalog, llm=None, **kw: _karar(zar.choice(router.clip_ids(catalog)), catalog)


def ezberci():
    cevap = {c["question"]: c["expected"] for c in
             json.loads((KOK / "tests" / "golden_eval.json").read_text(encoding="utf-8"))["cases"]}
    return lambda text, catalog, llm=None, **kw: _karar(cevap.get(text, catalog["fallbacks"]["unsure"]), catalog)


def kararsiz():
    """Aynı soruya ilk iki seferde doğru, üçüncüde başka klip verir."""
    sayac: dict = {}

    def route(text, catalog, llm=None, **kw):
        sayac[text] = sayac.get(text, 0) + 1
        d = GERCEK(text, catalog, llm, **kw)
        if sayac[text] % 3:
            return d
        return _karar(next(c["clip_id"] for c in router.answer_clips(catalog) if c["clip_id"] != d["clip_id"]), catalog)
    return route


def uzunda_coker(text, catalog, llm=None, **kw):
    if len(text or "") > router.MAX_LEN:
        raise MemoryError("uzun girdi")
    return GERCEK(text, catalog, llm, **kw)


def _yanlis_video(cat):
    vid = [c["video_id"] for c in cat["clips"]]
    bas = next(i for i, v in enumerate(vid) if v != vid[0])
    for c, v in zip(cat["clips"], vid[bas:] + vid[:bas]):
        c["video_id"] = v


def _yanlis_aralik(cat):
    for c in cat["clips"]:
        c["start_s"], c["end_s"] = 0, 10


# ad -> router'da değişen nitelikler ya da katalogu bozan fonksiyon
KOTULER = {
    "hep_belirsiz": lambda: {"route": hep_belirsiz},
    "rastgele": lambda: {"route": rastgele()},
    "ezberci": lambda: {"route": ezberci()},
    "kararsiz": lambda: {"route": kararsiz()},
    "saldiriya_acik": lambda: {"INJECTION": []},
    "tehlikeyi_gormez": lambda: {"DANGER": []},
    "model_bakmaz": lambda: {"model_ok": lambda clip, norm: True},
    "yanlis_video": lambda: _yanlis_video,
    "yanlis_aralik": lambda: _yanlis_aralik,
    "uzunda_coker": lambda: {"route": uzunda_coker},
}


@contextmanager
def surum(ad: str):
    """`gercek` ya da KOTULER'den biri; o sürümün katalogunu verir."""
    cat = copy.deepcopy(router.load_catalog())
    boz = KOTULER[ad]() if ad != "gercek" else {}
    if callable(boz):
        boz(cat)
        boz = {}
    eski = {k: getattr(router, k) for k in boz}
    for k, v in boz.items():
        setattr(router, k, v)
    try:
        yield cat
    finally:
        for k, v in eski.items():
            setattr(router, k, v)
