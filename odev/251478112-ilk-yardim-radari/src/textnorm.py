"""Text normalisation shared by the guard, the keyword scorer and catalog tags."""

from __future__ import annotations

import re
import unicodedata

_FOLD = str.maketrans({"ı": "i", "ş": "s", "ğ": "g", "ü": "u", "ö": "o", "ç": "c", "â": "a", "î": "i", "û": "u"})
_APOSTROPHES = re.compile(r"['’‘`´]")
_PUNCT = re.compile(r"[^\w\s]", re.UNICODE)
_SPACES = re.compile(r"\s+")


def normalize(text: str) -> str:
    """Turkish-aware lower-casing, fold to ASCII, drop apostrophes, punctuation -> space."""
    text = unicodedata.normalize("NFC", text or "")
    text = text.replace("İ", "i").replace("I", "ı").lower().translate(_FOLD)
    text = _APOSTROPHES.sub("", text)
    text = _PUNCT.sub(" ", text)
    return _SPACES.sub(" ", text).strip()


def letter_count(norm: str) -> int:
    return sum(ch.isalpha() for ch in norm)
