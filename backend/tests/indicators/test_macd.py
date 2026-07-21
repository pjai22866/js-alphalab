import pytest

from app.engines.indicators import get_indicator


def test_macd_matches_tradingview(reliance_daily):
    result = get_indicator("macd")(reliance_daily)
    assert result["macd"].iloc[-1] == pytest.approx(-1.750754263994395, abs=1e-6)
    assert result["macd_signal"].iloc[-1] == pytest.approx(-5.189393901080826, abs=1e-6)
    assert result["macd_hist"].iloc[-1] == pytest.approx(3.438639637086431, abs=1e-6)
