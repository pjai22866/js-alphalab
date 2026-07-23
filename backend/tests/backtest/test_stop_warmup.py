import pytest

from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import ALWAYS_TRUE_ENTRY_LONG, make_df

# A steady uptrend so ATR/swing-low warmup math has real, non-degenerate
# values to chew on (not flat prices, which would make true range trivially
# zero and swing lows constant).
BARS = [{"o": 100 + i, "h": 102 + i, "l": 99 + i, "c": 101 + i} for i in range(20)]


def _assert_entry_not_before(df, result, expected_entry_idx: int):
    # Position never closes in this synthetic data (huge target RR, no exit
    # rule, steady uptrend never touches the stop) -- so entry timing is
    # confirmed via the equity curve, not a completed Trade record, same
    # approach as test_warmup_skip.py.
    expected_entry_date = df["ts"].iloc[expected_entry_idx].date()
    equity_by_date = {ep["date"]: ep["equity"] for ep in result.equity_points}

    for d, equity in equity_by_date.items():
        if d < expected_entry_date:
            assert equity == pytest.approx(1_000_000), f"equity changed before entry on {d}"

    assert equity_by_date[expected_entry_date] != pytest.approx(1_000_000)


def test_atr_stop_does_not_crash_before_warmup_and_delays_entry_until_defined():
    df = make_df(BARS)
    config = validate_config(
        {
            "name": "test",
            "timeframe": "day",
            "date_range": {"from": "2024-01-01", "to": "2024-12-31"},
            "direction": "long",
            "entry_long": ALWAYS_TRUE_ENTRY_LONG,
            "risk": {
                "stop": {"type": "atr", "period": 14, "mult": 2.0},
                "target": {"type": "rr", "ratio": 100},
                "sizing": {"type": "risk_pct", "value": 1.0},
                "capital": 1_000_000,
                "commission_pct": 0,
                "slippage_pct": 0,
                "max_open_positions": 10,
            },
        }
    )

    # Must not raise -- entry signal fires from bar 0 (always-true condition)
    # but ATR(14) is NaN through index 12 (Wilder-seeded at index 13); the
    # old code would compute a NaN stop and crash math.floor() at fill time.
    result = run_backtest({"A": df}, config)

    # Signal only becomes live once ATR is defined (index 13's close);
    # fills at the next bar's open (index 14) -- never earlier.
    _assert_entry_not_before(df, result, expected_entry_idx=14)


def test_swing_stop_does_not_crash_before_warmup_and_delays_entry_until_defined():
    df = make_df(BARS)
    config = validate_config(
        {
            "name": "test",
            "timeframe": "day",
            "date_range": {"from": "2024-01-01", "to": "2024-12-31"},
            "direction": "long",
            "entry_long": ALWAYS_TRUE_ENTRY_LONG,
            "risk": {
                "stop": {"type": "swing", "period": 10, "buffer_pct": 0.5},
                "target": {"type": "rr", "ratio": 100},
                "sizing": {"type": "risk_pct", "value": 1.0},
                "capital": 1_000_000,
                "commission_pct": 0,
                "slippage_pct": 0,
                "max_open_positions": 10,
            },
        }
    )

    # Swing-low over a 10-bar window is NaN through index 8 (rolling min
    # needs 10 values, first defined at index 9); same crash risk as ATR.
    result = run_backtest({"A": df}, config)

    _assert_entry_not_before(df, result, expected_entry_idx=10)
