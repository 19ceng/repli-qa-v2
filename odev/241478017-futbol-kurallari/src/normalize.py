"""Türkçe-duyarlı metin normalizasyonu."""
from __future__ import annotations

import re
import unicodedata

# str.lower() Türkçe değildir: "I".lower() == "i", "İ".lower() == "i̇" (birleşik nokta).
_TR_UPPER = str.maketrans({"I": "ı", "İ": "i"})
_APOSTROPHES = re.compile(r"['\u2019\u2018`\u00b4]")
_NON_ALNUM = re.compile(r"[^a-z0-9]+")


def normalize(text: object) -> str:
    """TR küçük harf, aksan katlama (ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u), kesme işaretini birleştirme
    (taç'tan → tactan), diğer noktalamayı boşluğa çevirme."""
    if not isinstance(text, str):
        return ""
    t = text.translate(_TR_UPPER).lower()
    t = unicodedata.normalize("NFKD", t)
    t = "".join(ch for ch in t if not unicodedata.combining(ch)).replace("ı", "i")
    t = _APOSTROPHES.sub("", t)
    t = _NON_ALNUM.sub(" ", t)
    return " ".join(t.split())
