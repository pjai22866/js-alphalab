import pytest

from app.engines.indicators import get_indicator


def test_rsi_14_matches_tradingview(reliance_daily):
    result = get_indicator("rsi")(reliance_daily, period=14)
    assert result["rsi_14"].iloc[-1] == pytest.approx(54.910478070304094, abs=1e-6)
