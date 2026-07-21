import numpy as np
import pytest

from app.engines.analytics.risk_adjusted import compute_calmar, compute_sharpe, compute_sortino
from tests.analytics.helpers import EQUITY_POINTS

# Independent day-over-day returns, computed by hand from the fixture's raw
# equity values (not by calling the module under test):
# 105000/100000-1, 103000/105000-1, 108000/103000-1, 106000/108000-1,
# 110000/106000-1, 107000/110000-1, 112000/107000-1, 109000/112000-1, 115000/109000-1
RAW_EQUITY = [100_000, 105_000, 103_000, 108_000, 106_000, 110_000, 107_000, 112_000, 109_000, 115_000]


def _independent_returns():
    return [RAW_EQUITY[i] / RAW_EQUITY[i - 1] - 1 for i in range(1, len(RAW_EQUITY))]


def test_sharpe_matches_independent_calculation():
    returns = np.array(_independent_returns())
    expected_sharpe = (returns.mean() / returns.std(ddof=1)) * np.sqrt(252)

    result = compute_sharpe(EQUITY_POINTS, rf_annual=0.0)
    assert result == pytest.approx(expected_sharpe, rel=1e-9)


def test_sortino_matches_independent_calculation():
    returns = np.array(_independent_returns())
    downside = np.minimum(returns, 0)
    downside_deviation = np.sqrt((downside**2).mean())
    expected_sortino = (returns.mean() / downside_deviation) * np.sqrt(252)

    result = compute_sortino(EQUITY_POINTS, rf_annual=0.0)
    assert result == pytest.approx(expected_sortino, rel=1e-9)


def test_sharpe_undefined_when_std_zero():
    flat_equity = [
        {"date": p["date"], "equity": 100_000.0} for p in EQUITY_POINTS
    ]
    assert compute_sharpe(flat_equity) is None
    assert compute_sortino(flat_equity) is None


def test_calmar_uses_return_over_abs_max_dd():
    # from the drawdown test: max_dd_pct = -2.727272727...%; return_pct = 15%
    calmar = compute_calmar(return_metric_value_pct=15.0, max_dd_pct=-2.727272727272727)
    assert calmar == pytest.approx(15.0 / 2.727272727272727)


def test_calmar_infinite_when_no_drawdown():
    assert compute_calmar(return_metric_value_pct=10.0, max_dd_pct=0.0) == float("inf")
