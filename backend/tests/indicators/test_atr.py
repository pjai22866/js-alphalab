import pytest

from app.engines.indicators import get_indicator


def test_atr_14_matches_tradingview(reliance_daily):
    result = get_indicator("atr")(reliance_daily, period=14)
    assert result["atr_14"].iloc[-1] == pytest.approx(23.51523952176974, abs=1e-6)
