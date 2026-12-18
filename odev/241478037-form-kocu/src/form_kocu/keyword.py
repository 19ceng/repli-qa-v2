"""Aşama 1b: anahtar kelime eşleşmesi (JEV System One). Yalnızca TEK bir klibe işaret eden
açık eşleşmede karar verir; belirsizse None döner ve soru LLM seçiciye gider."""
import re

from .text import normalize

FALLBACK_ID = "FALLBACK_01"

# Tek başına karar verdirmeyecek kadar genel etiketler: bunlar yalnızca LLM istemine gider.
# Örn. "bacak gününde dizim ağrıyor" squat formu sorusu değildir; "bacak" kelimesi yetmez.
GENEL = {"bacak", "sirt", "gogus", "omuz", "kol", "form", "agri", "beslenme", "program",
         "bel", "sakatlik", "diz", "kanat", "hacim", "ne zaman", "sivi", "kas buyumesi"}


# Tıbbi soru (ilaç, teşhis, yaralanma): anahtar kelime katmanı karar VERMEZ, LLM'e bırakır;
# LLM sistem istemi bu soruları FALLBACK_01'e ("doktora/fizyoterapiste danış") yönlendirir.
# Eval'de bulundu: "dizimde menisküs yırtığı var, hangi ilacı..." -> "dizim" -> squat klibi.
TIBBI = re.compile(
    r"\b(ilac\w*|doz\w*|menisk\w*|ameliyat\w*|yirtig\w*|yirtik\w*|kirec\w*|fitik\w*|tansiyon\w*"
    r"|sislik\w*|kirik\w*|kirild\w*|teshis\w*|hastalig\w*|hastalik\w*|recete\w*|agri kesici\w*|tendon\w*)"
)


def _pattern(tag):
    t = normalize(tag)
    if not t:
        return None
    # Kısa etiketler (bel, row, kol...) yalnızca tam kelime; uzunlar Türkçe ekleri kabul eder.
    tail = r"\b" if len(t) <= 3 else r"\w*\b"
    return re.compile(r"\b" + re.escape(t) + tail)


def compile_index(catalog):
    index = []
    for c in catalog:
        if c["clip_id"] == FALLBACK_ID:
            continue
        pats = [(tag, p) for tag in c["tags"] if normalize(tag) not in GENEL and (p := _pattern(tag))]
        index.append((c["clip_id"], pats))
    return index


def match(query, catalog, index=None):
    """Tek açık kazanan varsa {clip_id, confidence, reason}, yoksa None."""
    q = normalize(query)
    if TIBBI.search(q):
        return None
    scores = []
    for clip_id, pats in index or compile_index(catalog):
        hit = [tag for tag, p in pats if p.search(q)]
        if hit:
            scores.append((sum(len(normalize(h)) for h in hit), clip_id, hit))
    if not scores:
        return None
    scores.sort(reverse=True)
    best = scores[0]
    second = scores[1][0] if len(scores) > 1 else 0
    if second and best[0] < 2 * second:
        return None  # belirsiz: birden fazla klip yakın skor aldı -> LLM karar versin
    conf = 0.95 if not second else 0.8
    return {"clip_id": best[1], "confidence": conf, "reason": "Anahtar kelime: " + ", ".join(best[2])}
