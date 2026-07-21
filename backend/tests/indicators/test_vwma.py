import pytest

from app.engines.indicators import get_indicator


def test_vwma_20_matches_tradingview(reliance_daily):
    result = get_indicator("vwma")(reliance_daily, period=20)
    assert result["vwma_20"].iloc[-1] == pytest.approx(1303.1292076762222, abs=1e-6)
