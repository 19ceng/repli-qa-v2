import pytest

from src.catalog import FALLBACK_ID


@pytest.mark.xfail(strict=True, reason="TDD-red: catalog.json yükleyici henüz yok")
def test_real_catalog_loads_and_is_valid():
    from src.catalog import load_catalog, validate_catalog

    cat = load_catalog()
    assert validate_catalog(cat) == []
    answers = [c for c in cat.values() if not c.is_fallback]
    assert len(answers) >= 20 and FALLBACK_ID in cat
    assert all(c.channel and c.source_url.endswith(c.video_id) for c in cat.values())
    assert all(isinstance(t, str) and t for c in cat.values() for t in c.tags)
