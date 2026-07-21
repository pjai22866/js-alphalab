from datetime import date

import pytest

from app.engines.analytics.drawdown import compute_drawdown
from tests.analytics.helpers import EQUITY_POINTS


def test_max_drawdown_hand_computed():
    # peak=110000 (day6), trough=107000 (day7): dd = (107000-110000)/110000*100 = -2.727272...%
    # this beats the day3 dd (103000 vs peak 105000 = -1.904761...%) and day9 dd
    # (109000 vs peak 112000 = -2.678571...%), so day7 is the true max drawdown.
    result = compute_drawdown(EQUITY_POINTS)

    assert result["max_dd_pct"] == pytest.approx(-2.727272727272727, abs=1e-9)
    assert result["peak_date"] == date(2024, 1, 6)
    assert result["trough_date"] == date(2024, 1, 7)
    assert result["duration_days"] == 1

    # day8 = 112000 >= peak (110000) -> recovers exactly one day after the trough
    assert result["recovery_date"] == date(2024, 1, 8)
    assert result["recovery_days"] == 1


def test_underwater_curve_covers_every_day():
    result = compute_drawdown(EQUITY_POINTS)
    assert len(result["underwater_curve"]) == len(EQUITY_POINTS)
    # day1 and day2 are both new peaks -> 0% drawdown
    assert result["underwater_curve"][0]["drawdown_pct"] == pytest.approx(0.0)
    assert result["underwater_curve"][1]["drawdown_pct"] == pytest.approx(0.0)
