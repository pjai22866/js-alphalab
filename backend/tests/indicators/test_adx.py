import pytest

from app.engines.indicators import get_indicator


def test_adx_14_matches_tradingview(reliance_daily):
    result = get_indicator("adx")(reliance_daily, period=14)
    assert result["adx_14"].iloc[-1] == pytest.approx(13.981898981205152, abs=1e-6)
    assert result["di_plus"].iloc[-1] == pytest.approx(23.30256561405549, abs=1e-6)
    assert result["di_minus"].iloc[-1] == pytest.approx(17.14951856126847, abs=1e-6)
