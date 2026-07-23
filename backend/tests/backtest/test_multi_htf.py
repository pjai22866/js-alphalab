import pandas as pd
import pytest

from app.engines.backtest.engine import run_backtest
from app.engines.strategy.evaluator import generate_signals
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import ALWAYS_TRUE_ENTRY_LONG, IST


def make_ts_df(rows: list[tuple[str, float]]) -> pd.DataFrame:
    """rows: list of (iso_timestamp, close) pairs -- explicit, possibly
    sparse timestamps, needed here since the two HTF frames (1h, day) and
    the base (15m) frame don't share a uniform bar count per day."""
    return pd.DataFrame(
        [
            {
                "ts": pd.Timestamp(ts, tz=IST),
                "open": close,
                "high": close,
                "low": close,
                "close": close,
                "volume": 1000,
            }
            for ts, close in rows
        ]
    )


def _config_dict(**overrides) -> dict:
    config = {
        "name": "test",
        "timeframe": "15m",
        "date_range": {"from": "2024-01-01", "to": "2024-12-31"},
        "direction": "long",
        "entry_long": ALWAYS_TRUE_ENTRY_LONG,
        "risk": {
            "stop": {"type": "fixed", "pct": 90},
            "target": {"type": "rr", "ratio": 100},
            "sizing": {"type": "risk_pct", "value": 1.0},
            "capital": 1_000_000,
            "commission_pct": 0,
            "slippage_pct": 0,
            "max_open_positions": 10,
        },
    }
    config.update(overrides)
    return config


# --- 1h HTF frame: condition is close > 10.
# Hour1 (09:15) close=5   -> False
# Hour2 (10:15) close=20  -> True  (becomes visible starting at Hour3's ts, D019)
# Hour3 (11:15) close=20  -> exists only to make Hour2's value "available"
HTF_1H_DF = make_ts_df(
    [
        ("2024-01-01 09:15", 5),
        ("2024-01-01 10:15", 20),
        ("2024-01-01 11:15", 20),
    ]
)

# --- day HTF frame: condition is close > 100.
# Day1 (Jan1 09:15) close=90  -> False
# Day2 (Jan2 09:15) close=150 -> True (becomes visible starting Day3's ts)
# Day3 (Jan3 09:15) close=150 -> exists only to make Day2's value "available"
HTF_DAY_DF = make_ts_df(
    [
        ("2024-01-01 09:15", 90),
        ("2024-01-02 09:15", 150),
        ("2024-01-03 09:15", 150),
    ]
)

# --- base (15m) frame -- entry_long is always-true, so every bar's outcome
# is driven entirely by the HTF gates:
#   T1 (Jan1 09:30): before both gates flip           -> both False
#   T2 (Jan1 11:30): after the 1h gate flips (11:15)  -> 1h True, day False
#   T3 (Jan3 09:30): after BOTH gates have flipped     -> both True
#   T4 (Jan3 09:45): the tick after T3 -- where a T3 signal fills (D030),
#                    open=100 (fill price) but close=105 so a real position
#                    opening here shows a nonzero paper gain on the SAME
#                    bar's mark-to-market (distinguishing "position opened"
#                    from "opened but coincidentally flat").
BASE_15M_DF = pd.concat(
    [
        make_ts_df([("2024-01-01 09:30", 100), ("2024-01-01 11:30", 100), ("2024-01-03 09:30", 100)]),
        pd.DataFrame(
            [
                {
                    "ts": pd.Timestamp("2024-01-03 09:45", tz=IST),
                    "open": 100,
                    "high": 106,
                    "low": 100,
                    "close": 105,
                    "volume": 1000,
                }
            ]
        ),
    ],
    ignore_index=True,
)

HTF_FILTERS = [
    {"timeframe": "1h", "all": [{"left": {"price": "close"}, "op": "gt", "right": {"const": 10}}]},
    {"timeframe": "day", "all": [{"left": {"price": "close"}, "op": "gt", "right": {"const": 100}}]},
]


def test_multi_htf_gates_are_anded_together_bar_by_bar():
    # Direct signal-level check -- immune to any fill-timing ambiguity
    # (a signal computed on bar N's close doesn't fill until bar N+1, which
    # can land on a different calendar day, so asserting through delayed
    # equity effects can't reliably distinguish "correctly blocked" from
    # "fired but hasn't filled yet"; checking generate_signals()'s output
    # directly has no such gap).
    config = validate_config(_config_dict(htf_filters=HTF_FILTERS))
    htf_data = {"1h": HTF_1H_DF, "day": HTF_DAY_DF}

    signals = generate_signals(BASE_15M_DF, config, htf_data)

    # T1: both gates false. T2: 1h true, day still false -- must NOT fire
    # (proves AND, not OR: an OR bug would flip T2 to True). T3, T4: both
    # gates true.
    assert list(signals["entry_long"]) == [False, False, True, True]


def test_entry_fills_via_full_engine_once_both_gates_pass():
    # Full-pipeline integration check: the signal computed at T3 (once both
    # gates are confirmed true) actually results in a filled position at
    # T4's open (D030 next-bar-open fill), proving the engine wiring (not
    # just the signal math) is correct end to end.
    config = validate_config(_config_dict(htf_filters=HTF_FILTERS))
    htf_data = {"1h": {"A": HTF_1H_DF}, "day": {"A": HTF_DAY_DF}}

    result = run_backtest({"A": BASE_15M_DF}, config, htf_data)

    equity_by_date = {ep["date"]: ep["equity"] for ep in result.equity_points}
    jan1 = BASE_15M_DF["ts"].iloc[1].date()
    jan3 = BASE_15M_DF["ts"].iloc[3].date()

    # Nothing should have filled by the end of Jan1 (T1, T2 both blocked).
    assert equity_by_date[jan1] == pytest.approx(1_000_000)
    # T4's close (105) differs from its open (100, the fill price) -- if a
    # position opened here, marking it to market at 105 must move equity.
    assert equity_by_date[jan3] != pytest.approx(1_000_000)


def test_missing_data_for_one_configured_htf_timeframe_fails_safe():
    # Same config (both HTF filters configured) but the "day" timeframe's
    # data is missing entirely for this symbol -- that gate can't be
    # verified, so it must fail safe (no entries at all), never silently
    # fall back to "ungated".
    config = validate_config(_config_dict(htf_filters=HTF_FILTERS))
    htf_data = {"1h": {"A": HTF_1H_DF}}  # "day" intentionally omitted

    result = run_backtest({"A": BASE_15M_DF}, config, htf_data)

    assert all(ep["equity"] == pytest.approx(1_000_000) for ep in result.equity_points)
