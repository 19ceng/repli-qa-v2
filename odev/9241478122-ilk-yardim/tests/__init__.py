import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))


class SpyLLM:
    """Sahte LLM: çağrılırsa kaydeder; `reply` verilmişse onu döndürür, yoksa test kırılır."""

    def __init__(self, reply=None, raises=None):
        self.calls = []
        self.reply = reply
        self.raises = raises

    def __call__(self, query, options):
        self.calls.append((query, options))
        if self.raises:
            raise self.raises
        if self.reply is None:
            raise AssertionError("LLM'e gitmemesi gereken bir girdi LLM'e gitti")
        return self.reply
