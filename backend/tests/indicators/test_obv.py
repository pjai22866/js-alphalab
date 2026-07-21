import pytest

from app.engines.indicators import get_indicator


def test_obv_matches_tradingview(reliance_daily):
    result = get_indicator("obv")(reliance_daily)
    assert result["obv"].iloc[-1] == pytest.approx(-237050849.0, abs=1e-6)
