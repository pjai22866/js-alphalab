import pytest

from app.engines.analytics.pnl import compute_cagr_or_return, compute_net_pnl
from tests.analytics.helpers import EQUITY_POINTS, STARTING_CAPITAL


def test_net_pnl():
    result = compute_net_pnl(EQUITY_POINTS, STARTING_CAPITAL)
    assert result["net_pnl"] == pytest.approx(15_000.0)
    assert result["net_pnl_pct"] == pytest.approx(15.0)


def test_return_under_one_year_uses_plain_return_not_cagr():
    result = compute_cagr_or_return(EQUITY_POINTS, STARTING_CAPITAL)
    assert result["metric"] == "return_pct"
    assert result["value"] == pytest.approx(15.0)
    assert result["note"] is not None
