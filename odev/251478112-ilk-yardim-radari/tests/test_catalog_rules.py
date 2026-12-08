import pytest

from src.catalog import FALLBACK_ID
from tests.helpers import clip, small_catalog


@pytest.mark.xfail(strict=True, reason="TDD-red: katalog doğrulayıcı henüz yok")
def test_validate_catalog_rules():
    from src.catalog import validate_catalog

    assert validate_catalog(small_catalog()) == []
    too_short = {**small_catalog(), "KISA": clip("KISA", "x", ("a",), start=5, end=12)}
    too_long = {**small_catalog(), "UZUN": clip("UZUN", "x", ("a",), start=0, end=75)}
    no_fallback = {k: v for k, v in small_catalog().items() if k != FALLBACK_ID}
    assert any("KISA" in e for e in validate_catalog(too_short))
    assert any("UZUN" in e for e in validate_catalog(too_long))
    assert any(FALLBACK_ID in e for e in validate_catalog(no_fallback))
