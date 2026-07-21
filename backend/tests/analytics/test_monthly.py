from datetime import date

import pytest

from app.engines.analytics.monthly import compute_monthly_returns
from tests.analytics.helpers import EQUITY_POINTS, STARTING_CAPITAL


def test_single_month_return_hand_computed():
    # entire fixture is within January -> one month entry, return relative to starting_capital
    result = compute_monthly_returns(EQUITY_POINTS, STARTING_CAPITAL)
    assert result == {2024: {1: pytest.approx(15.0)}}


def test_two_month_chaining_hand_computed():
    points = [
        {"date": date(2024, 1, 1), "equity": 100_000.0},
        {"date": date(2024, 1, 31), "equity": 110_000.0},  # Jan: 110000/100000-1 = 10%
        {"date": date(2024, 2, 15), "equity": 99_000.0},  # Feb: 99000/110000-1 = -10%
    ]
    result = compute_monthly_returns(points, starting_capital=100_000.0)
    assert result[2024][1] == pytest.approx(10.0)
    assert result[2024][2] == pytest.approx(-10.0)
