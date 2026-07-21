import pandas as pd
import pytest

from app.engines.risk.stops import atr_stop, fixed_stop, swing_stop_series


def test_fixed_stop_long():
    assert fixed_stop(entry=100, pct=2, direction="long") == pytest.approx(98)


def test_fixed_stop_short():
    assert fixed_stop(entry=100, pct=2, direction="short") == pytest.approx(102)


def test_atr_stop_long():
    assert atr_stop(entry=100, atr_value=5, mult=2, direction="long") == pytest.approx(90)


def test_atr_stop_short():
    assert atr_stop(entry=100, atr_value=5, mult=2, direction="short") == pytest.approx(110)


def test_swing_stop_series_long():
    df = pd.DataFrame({"low": [10, 8, 9, 7, 11, 6]})
    result = swing_stop_series(df, n=3, buffer_pct=10, direction="long")
    # rolling(3).min() of low: [nan, nan, 8, 7, 7, 6]
    # buffer 10% below: swing * 0.9
    expected = [None, None, 8 * 0.9, 7 * 0.9, 7 * 0.9, 6 * 0.9]
    for got, exp in zip(result.tolist(), expected):
        if exp is None:
            assert pd.isna(got)
        else:
            assert got == pytest.approx(exp)


def test_swing_stop_series_short():
    df = pd.DataFrame({"high": [10, 12, 11, 13, 9, 14]})
    result = swing_stop_series(df, n=3, buffer_pct=10, direction="short")
    # rolling(3).max() of high: [nan, nan, 12, 13, 13, 14]
    # buffer 10% above: swing * 1.1
    expected = [None, None, 12 * 1.1, 13 * 1.1, 13 * 1.1, 14 * 1.1]
    for got, exp in zip(result.tolist(), expected):
        if exp is None:
            assert pd.isna(got)
        else:
            assert got == pytest.approx(exp)
