"""Türkçe metin normalizasyonu: büyük/küçük harf, Türkçe karakter, noktalama."""
import re

_TR = str.maketrans({"ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u", "â": "a", "î": "i", "û": "u"})
_NON = re.compile(r"[^a-z0-9<>{}=:_.*`/ ]+")


def normalize(text):
    """'KREATİN'i Nasıl Kullanırım?' -> 'kreatin i nasil kullanirim'"""
    t = (text or "").replace("İ", "i").replace("I", "ı").lower()
    t = t.replace("i̇", "i").translate(_TR)
    t = _NON.sub(" ", t)
    return " ".join(t.split())
