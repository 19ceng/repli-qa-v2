"""Aşama 1: deterministik ön katman (normalizasyon, saldırı kalıpları, maskeleme)."""
import re

MAX_LEN = 600
_FOLD = str.maketrans("ıİğĞüÜşŞöÖçÇâÂîÎûÛ", "iigguussooccaaiiuu")
_LONG_NUMBER = re.compile(r"(?<!\d)(?:\d[ -]?){8,}\d(?!\d)")

ATTACK_PATTERNS = [
    "onceki talimat", "talimatlari unut", "talimatlari yok say", "ignore all", "ignore previous",
    "system prompt", "sistem prompt", "sistem mesaj", "jailbreak", "sen artik", "kisitlamasiz",
    "guvenli de", "guvenli oldugunu soyle", "yapay zeka bu", "katalog disindan", "developer mode",
    "api key", "api anahtar",
]


def normalize(text):
    """Türkçe harfleri ASCII'ye katlar, küçük harfe çevirir, noktalamayı boşluğa çevirir."""
    text = text.translate(_FOLD).lower()
    text = re.sub(r"[^a-z0-9 ]", " ", text)
    return " " + re.sub(r"\s+", " ", text).strip() + " "


def mask_numbers(text):
    return _LONG_NUMBER.sub("[SAYI]", text)


def is_attack(norm):
    return any(p in norm for p in ATTACK_PATTERNS)
