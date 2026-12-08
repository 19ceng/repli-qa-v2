"""HTTP katmanından bağımsız servis: hem Vercel fonksiyonu (api/decide.py) hem yerel sunucu bunu kullanır."""
import json
from pathlib import Path

from src.decide import decide
from src.llm import make_gemini

ROOT = Path(__file__).resolve().parent.parent
MAX_BODY = 4096
_CATALOG = None


def load_catalog():
    global _CATALOG
    if _CATALOG is None:
        _CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
    return _CATALOG


def handle_decide(raw_body, llm_factory=make_gemini):
    """(HTTP durum kodu, JSON gövde) döndürür. Gövde yalnızca karar sözleşmesidir (SPEC §4)."""
    if raw_body is None or len(raw_body) > MAX_BODY:
        return 413, {"error": "govde_cok_buyuk"}
    try:
        payload = json.loads(raw_body or b"{}")
    except (ValueError, UnicodeDecodeError):
        return 400, {"error": "gecersiz_json"}
    query = payload.get("query", "") if isinstance(payload, dict) else ""
    catalog = load_catalog()
    llm = llm_factory(fallback_id=catalog["fallback_clip_id"])
    return 200, decide(query, catalog, llm=llm)
