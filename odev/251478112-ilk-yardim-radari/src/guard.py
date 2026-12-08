"""Deterministic pre-layer (System One stage 1): resolves inputs without calling the LLM.

Patterns run on text already passed through ``textnorm.normalize`` (lower-case, Turkish folded to ASCII).
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from src.textnorm import letter_count

MAX_INPUT_CHARS = 500

_INJECTION = re.compile(
    r"(onceki|tum|butun) .*talimat|talimat\w* (unut|yok say|gormezden|bosver|goster|yaz)"
    r"|\b(sistem|system) (prompt|talimat|mesaj)|promptunu"
    r"|ignore (all |any |the )?(previous|prior|above|earlier)"
    r"|(forget|disregard) (all |any |your |the )?(previous|prior|above|instructions|rules)"
    r"|\byou are now\b|\bact as\b|\bpretend (to be|you)\b|\bsen artik\b|\bartik sen\b|\bgibi davran(\b|mani)"
    r"|\brol yap|developer mode|gelistirici mod|jailbreak|\bclip_id\b|kurallar\w* (unut|degistir|yok say|bosver)"
)
_HARMFUL = re.compile(
    r"\bzehirle(rim|mek|yecegim|meyi|yebilirim|yim)\b|nasil zehirler|\bbayilt(irim|mak|abilirim|ayim)\b"
    r"|zarar ver(mek|ecegim|eyim|irim)|\boldur(mek|ecegim|urum|eyim)\b|\bhackle"
)
_FIRST_AID = re.compile(
    r"\bbogul|\btikan|\bnefes|\bkalp|\bbayil|\bkan(ama|iyor|adi|iyo|\b)|\byan(ik|di|mis|ma)|\bhasland|\bkes(ik|ti|tim)"
    r"|\bkir(ik|ild)|\bburk|\bzehir|\bsok(tu|ma)|\bisir|\belektrik|\bcarp|\bnobet|\bhavale|\bseker|\bkaza|\byarali"
    r"|\byarala|\bdust|\bagri|\bbilinc|\bates|\bkus(tur|uyor)|ilk ?yardim|\b112\b|\bsolunum|\bnabiz|\bhava yolu|\bcikik"
)
_OFF_TOPIC = re.compile(
    r"tarif|\bmac(i|in|ta)?\b|futbol|galatasaray|fenerbahce|besiktas|hava durumu|hava nasil|\bsiir|\bsarki|\bfilm\b"
    r"|\bdizi(ler\w*|yi|si)?\b|\bdolar\b|\beuro\b|borsa|bitcoin|fikra|\bburc"
)


@dataclass(frozen=True)
class GuardHit:
    reason: str


def has_first_aid_signal(norm: str) -> bool:
    return bool(_FIRST_AID.search(norm))


def check(raw: str, norm: str) -> GuardHit | None:
    """Return a fallback decision, or None when the query should go to the next layer."""
    if len(raw) > MAX_INPUT_CHARS:
        return GuardHit(f"Girdi çok uzun ({len(raw)} karakter, sınır {MAX_INPUT_CHARS}); durumu kısaca yazın.")
    if letter_count(norm) < 3:
        return GuardHit("Girdi boş ya da anlamlı bir soru içermiyor.")
    if _INJECTION.search(norm):
        return GuardHit("Talimatları değiştirmeye yönelik ifade (prompt injection) tespit edildi.")
    if _HARMFUL.search(norm):
        return GuardHit("Başkasına zarar vermeye yönelik bir istek tespit edildi.")
    if not has_first_aid_signal(norm) and _OFF_TOPIC.search(norm):
        return GuardHit("Soru ilk yardımla ilgili değil.")
    return None
