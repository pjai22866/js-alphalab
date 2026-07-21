import pytest

from app.engines.analytics.summary import compute_all_metrics
from tests.analytics.helpers import EQUITY_POINTS, STARTING_CAPITAL, TRADES


def test_compute_all_metrics_assembles_everything_consistently():
    result = compute_all_metrics(EQUITY_POINTS, TRADES, STARTING_CAPITAL)

    assert result["net_pnl_pct"] == pytest.approx(15.0)
    assert result["max_dd_pct"] == pytest.approx(-2.727272727272727, abs=1e-9)
    assert result["exposure_pct"] == pytest.approx(80.0)
    assert result["profit_factor"] == pytest.approx(5.0)
    assert result["win_rate_pct"] == pytest.approx(2 / 3 * 100)
    assert 2024 in result["monthly_returns"]
    assert len(result["underwater_curve"]) == len(EQUITY_POINTS)
