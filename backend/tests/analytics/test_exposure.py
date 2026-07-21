import pytest

from app.engines.analytics.exposure import compute_exposure
from tests.analytics.helpers import EQUITY_POINTS, TRADES


def test_exposure_hand_computed():
    # Trade A covers Jan 1-3, Trade B covers Jan 4-5, Trade C covers Jan 6-8.
    # Combined: Jan 1-8 covered (8 days), Jan 9-10 not covered, out of 10 total days.
    result = compute_exposure(EQUITY_POINTS, TRADES)
    assert result == pytest.approx(80.0)


def test_exposure_zero_with_no_trades():
    assert compute_exposure(EQUITY_POINTS, []) == pytest.approx(0.0)
