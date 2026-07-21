import pytest

from app.engines.indicators import get_indicator


def test_ema_20_matches_tradingview(reliance_daily):
    result = get_indicator("ema")(reliance_daily, period=20)
    assert result["ema_20"].iloc[-1] == pytest.approx(1306.1963662002386, abs=1e-6)
