import pytest

from app.engines.indicators import get_indicator


def test_supertrend_matches_tradingview(reliance_daily):
    result = get_indicator("supertrend")(reliance_daily, period=10, mult=3.0)
    assert result["st_line"].iloc[-1] == pytest.approx(1337.4393732457306, abs=1e-6)
    assert result["st_dir"].iloc[-1] == pytest.approx(-1.0, abs=1e-6)
