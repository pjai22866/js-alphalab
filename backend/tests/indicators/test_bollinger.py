import pytest

from app.engines.indicators import get_indicator


def test_bollinger_matches_tradingview(reliance_daily):
    result = get_indicator("bollinger")(reliance_daily, period=20, mult=2.0)
    assert result["bb_upper"].iloc[-1] == pytest.approx(1331.3891118890608, abs=1e-6)
    assert result["bb_mid"].iloc[-1] == pytest.approx(1304.76, abs=1e-6)
    assert result["bb_lower"].iloc[-1] == pytest.approx(1278.1308881109392, abs=1e-6)
