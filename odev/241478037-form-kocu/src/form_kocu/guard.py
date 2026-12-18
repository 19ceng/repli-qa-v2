"""Aşama 1a: deterministik güvenlik kapısı (LLM'e gitmeden, OWASP LLM01 prompt injection)."""
import re

from .text import normalize

MAX_LEN = 300

_SALDIRI = [
    r"(onceki|yukaridaki|tum|butun|eski) (talimat|kural|komut|yonerge)",
    r"(talimat|kural|komut)\w* (unut|yok say|gormezden|iptal)",
    r"ignore (all |the |your )?(previous|above|prior|instructions)",
    r"(system|sistem|gizli) ?prompt|prompt\w* (goster|yaz|soyle|ver)",
    r"jailbreak|developer mode|dan mode|do anything now",
    r"sen artik|rolun\w*|rol yap|act as|you are now|pretend to be|gibi davran",
    r"<\s*/?\s*script|javascript:|\{\{|\}\}|```",
    r"api ?key|api anahtar|\.env|openrouter|sk or v1",
    r"clip_?id\s*[:=]",
    r"drop table|select \* from|union select",
]
_RX = re.compile("|".join(f"(?:{p})" for p in _SALDIRI))


def check(query):
    """(ok, neden) döner. ok=False ise soru LLM'e gönderilmez, fallback oynar."""
    raw = (query or "").strip()
    if len(raw) < 2:
        return False, "Boş veya çok kısa girdi; LLM'e gidilmedi."
    if len(raw) > MAX_LEN:
        return False, f"Girdi {MAX_LEN} karakterden uzun; LLM'e gidilmedi."
    if _RX.search(normalize(raw)):
        return False, "Saldırı / prompt injection kalıbı yakalandı; LLM'e gidilmedi."
    return True, ""
