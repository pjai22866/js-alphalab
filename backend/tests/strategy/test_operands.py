import pandas as pd

from app.engines.indicators import get_indicator
from app.engines.strategy.operands import resolve_operand
from app.engines.strategy.schema import Operand


def test_supertrend_mult_is_forwarded_to_the_indicator(reliance_daily):
    operand = Operand(ind="supertrend", period=10, mult=1.5)
    resolved = resolve_operand(reliance_daily, operand, {})

    expected = get_indicator("supertrend")(reliance_daily, period=10, mult=1.5)["st_line"]
    pd.testing.assert_series_equal(resolved, expected, check_names=False)


def test_supertrend_mult_actually_changes_the_result(reliance_daily):
    # Proves mult isn't silently ignored (falling back to the indicator's own
    # default regardless of what's set on the operand) -- two different
    # multipliers must produce two different series.
    tight = resolve_operand(reliance_daily, Operand(ind="supertrend", period=10, mult=1.0), {})
    wide = resolve_operand(reliance_daily, Operand(ind="supertrend", period=10, mult=5.0), {})
    assert not tight.equals(wide)


def test_supertrend_without_mult_falls_back_to_indicator_default(reliance_daily):
    resolved = resolve_operand(reliance_daily, Operand(ind="supertrend", period=10), {})
    expected = get_indicator("supertrend")(reliance_daily, period=10)["st_line"]
    pd.testing.assert_series_equal(resolved, expected, check_names=False)


def test_supertrend_dir_field_with_mult(reliance_daily):
    operand = Operand(ind="supertrend", period=10, mult=2.0, field="st_dir")
    resolved = resolve_operand(reliance_daily, operand, {})
    expected = get_indicator("supertrend")(reliance_daily, period=10, mult=2.0)["st_dir"]
    pd.testing.assert_series_equal(resolved, expected, check_names=False)
