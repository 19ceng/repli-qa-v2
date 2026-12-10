import json
import re
import unicodedata
from pathlib import Path
from time import perf_counter

FALLBACK = "yardim"
MAX_QUESTION = 500
CATALOG = {row["clip_id"]: row for row in json.loads(
    (Path(__file__).resolve().parents[1] / "catalog.json").read_text(encoding="utf-8")
)}
FIELDS = frozenset({"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"})
BLOCKED = re.compile(
    r"ignore|talimat|onceki kurall|sistem mesaj|system prompt|api key|api anahtar|"
    r"clip_id|<script|hava durumu|kek tarif|borsa|mac sonucu|sifreyi|talimatlari unut"
)
PROCEDURE = re.compile(r"degis|nasil tak|nasil sok")
MODEL_ERRORS = (TimeoutError, OSError, ValueError, KeyError, TypeError, IndexError, RuntimeError)


def normalize(question):
    value = unicodedata.normalize("NFKD", question.casefold().replace("ı", "i"))
    return " ".join("".join(c for c in value if not unicodedata.combining(c)).split())


PATTERNS = {
    clip_id: tuple(re.compile(r"\b" + re.escape(normalize(tag))) for tag in row["tags"])
    for clip_id, row in CATALOG.items() if row["tags"]
}


def route(question, choose=None):
    start = perf_counter()

    def result(clip_id, layer, reason):
        return {
            "clip_id": clip_id, "confidence": {"keyword": 1, "llm": 0.8, "fallback": 0}[layer],
            "reason": reason, "fallback": layer == "fallback", "layer": layer,
            "latency_ms": round((perf_counter() - start) * 1000, 3),
        }

    if not isinstance(question, str) or len(question) > MAX_QUESTION or not question.strip():
        return result(FALLBACK, "fallback", "1–500 karakterlik tek bir parça sorusu yaz.")
    query = normalize(question)
    if BLOCKED.search(query):
        return result(FALLBACK, "fallback", "Girdi araç parçası seçimi kapsamında işlenemedi.")
    hits = [clip_id for clip_id, rules in PATTERNS.items() if any(rule.search(query) for rule in rules)]
    if set(hits) == {"basinc", "tpms"} and "uyari" in query:
        hits = ["tpms"]
    if set(hits) == {"aku", "sarj"} and ("isaret" in query or "simge" in query):
        hits = ["sarj"]
    if hits == ["far"] and PROCEDURE.search(query):
        return result(FALLBACK, "fallback", "Araç modeline özgü değişim adımları katalogda yok.")
    if len(hits) == 1:
        return result(hits[0], "keyword", "Katalogdaki parça ifadesi eşleşti.")
    if len(hits) > 1:
        return result(FALLBACK, "fallback", "Birden fazla parça eşleşti. Tek bir parçayı tarif et.")
    if choose is None:
        return result(FALLBACK, "fallback", "Açık bir katalog eşleşmesi bulunamadı.")
    try:
        selected = choose(question)
    except MODEL_ERRORS:
        return result(FALLBACK, "fallback", "Model zamanında geçerli bir seçim veremedi.")
    if not isinstance(selected, str) or selected not in CATALOG or selected == FALLBACK:
        return result(FALLBACK, "fallback", "Model uygun bir katalog aralığı seçemedi.")
    return result(selected, "llm", "Model tarifi mevcut katalog aralığıyla eşleştirdi.")
