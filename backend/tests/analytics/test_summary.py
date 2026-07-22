import pytest

from app.engines.analytics.summary import compute_all_metrics
from tests.analytics.helpers import DIRECTION_TRADES, EQUITY_POINTS, STARTING_CAPITAL, TRADES


def test_compute_all_metrics_assembles_everything_consistently():
    result = compute_all_metrics(EQUITY_POINTS, TRADES, STARTING_CAPITAL)

    assert result["net_pnl_pct"] == pytest.approx(15.0)
    assert result["max_dd_pct"] == pytest.approx(-2.727272727272727, abs=1e-9)
    assert result["exposure_pct"] == pytest.approx(80.0)
    assert result["profit_factor"] == pytest.approx(5.0)
    assert result["win_rate_pct"] == pytest.approx(2 / 3 * 100)
    assert 2024 in result["monthly_returns"]
    assert len(result["underwater_curve"]) == len(EQUITY_POINTS)

    # EQUITY_POINTS spans a single calendar month (Jan 2024), so the single
    # aggregate matches net_pnl_pct/net_pnl exactly.
    assert result["avg_monthly_return_pct"] == pytest.approx(15.0)
    assert result["avg_monthly_pnl"] == pytest.approx(15_000.0)

    assert result["total_fees"] == pytest.approx(4.5)
    assert result["avg_win_duration_bars"] == pytest.approx(2.0)
    assert result["avg_loss_duration_bars"] == pytest.approx(1.0)
    assert result["exit_reason_breakdown"]["tp"]["count"] == 2
    assert "direction_breakdown" not in result

    distribution = result["trade_pnl_distribution"]
    assert len(distribution) == 12
    assert sum(b["count"] for b in distribution) == len(TRADES)


def test_compute_all_metrics_includes_direction_breakdown_when_both():
    result = compute_all_metrics(EQUITY_POINTS, DIRECTION_TRADES, STARTING_CAPITAL, direction="both")

    assert "direction_breakdown" in result
    assert result["direction_breakdown"]["long"]["count"] == 2
    assert result["direction_breakdown"]["short"]["count"] == 2
