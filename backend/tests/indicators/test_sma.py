import pytest

from app.engines.indicators import get_indicator


def test_sma_20_matches_tradingview(reliance_daily):
    result = get_indicator("sma")(reliance_daily, period=20)
    assert result["sma_20"].iloc[-1] == pytest.approx(1304.76, abs=1e-6)
