import pytest

from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import ALWAYS_TRUE_ENTRY_LONG, make_df, make_intraday_df

EXIT_ON_CLOSE_BELOW_50 = {
    "all": [{"left": {"price": "close"}, "op": "lt", "right": {"const": 50}}]
}
EXIT_ON_CLOSE_BELOW_10 = {
    "all": [{"left": {"price": "close"}, "op": "lt", "right": {"const": 10}}]
}


def _config(**overrides) -> dict:
    config = {
        "name": "test",
        "timeframe": "day",
        "date_range": {"from": "2024-01-01", "to": "2024-12-31"},
        "direction": "long",
        "entry_long": ALWAYS_TRUE_ENTRY_LONG,
        "exit_long": EXIT_ON_CLOSE_BELOW_50,
        "risk": {
            "stop": {"type": "fixed", "pct": 70},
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


def test_exit_fires_on_finer_exit_timeframe_independently_of_entry_timeframe():
    # Base (entry) timeframe: 4 daily bars. Close never drops below 50 on any
    # daily bar -- if exit rules only ever saw this frame, the exit condition
    # (close < 50) would never fire at all.
    base_df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},  # day0: entry signal fires
            {"o": 100, "h": 101, "l": 99, "c": 100},  # day1: entry FILLS at open=100
            {"o": 100, "h": 101, "l": 99, "c": 100},  # day2: daily close never < 50
            {"o": 100, "h": 101, "l": 99, "c": 100},  # day3: daily close never < 50
        ]
    )
    # Finer exit_timeframe frame: day2's 3rd sub-bar closes at 40 (< 50),
    # invisible at the daily level. Exit should fire there and fill at the
    # very next sub-bar's open (44) -- same tick that day, not day3.
    exit_df = make_intraday_df(
        [
            [{"o": 100, "h": 101, "l": 99, "c": 100}] * 4,  # day0
            [{"o": 100, "h": 101, "l": 99, "c": 100}] * 4,  # day1
            [
                {"o": 100, "h": 101, "l": 99, "c": 100},
                {"o": 100, "h": 101, "l": 99, "c": 100},
                {"o": 100, "h": 100, "l": 39, "c": 40},  # exit condition true here
                {"o": 44, "h": 45, "l": 43, "c": 44},  # fill happens at THIS open
            ],
            [{"o": 100, "h": 101, "l": 99, "c": 100}] * 4,  # day3
        ]
    )

    config = validate_config(_config(timeframe="day", exit_timeframe="15m"))
    result = run_backtest({"A": base_df}, config, exit_data={"A": exit_df})

    assert len(result.trades) == 1
    trade = result.trades[0]
    assert trade.entry_price == pytest.approx(100)
    assert trade.exit_reason == "exit_rule"
    assert trade.exit_ts == exit_df["ts"].iloc[11]  # day2's 4th sub-bar (index 8+3)
    assert trade.exit_price == pytest.approx(44)
    # exit_bar_index must stay in BASE-timeframe units (day2 == base row 2),
    # not the exit_df's own row index, so avg-hold-in-bars stays meaningful.
    assert trade.exit_bar_index == 2
    assert trade.entry_bar_index == 1


def test_exit_timeframe_fill_is_next_tick_open_never_the_triggering_bar_price():
    # A cleaner, single-purpose no-lookahead check: the triggering sub-bar's
    # own open/close (100/40) must never appear as the fill price -- only the
    # following sub-bar's open (77) is a valid fill.
    base_df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},
            {"o": 100, "h": 101, "l": 99, "c": 100},
            {"o": 100, "h": 101, "l": 99, "c": 100},
        ]
    )
    exit_df = make_intraday_df(
        [
            [{"o": 100, "h": 101, "l": 99, "c": 100}] * 4,
            [{"o": 100, "h": 101, "l": 99, "c": 100}] * 4,
            [
                {"o": 100, "h": 100, "l": 39, "c": 40},  # triggers exit_rule on close
                {"o": 77, "h": 78, "l": 76, "c": 77},  # must fill HERE, at this open
                {"o": 60, "h": 61, "l": 59, "c": 60},
                {"o": 60, "h": 61, "l": 59, "c": 60},
            ],
        ]
    )

    config = validate_config(_config(timeframe="day", exit_timeframe="15m"))
    result = run_backtest({"A": base_df}, config, exit_data={"A": exit_df})

    assert len(result.trades) == 1
    trade = result.trades[0]
    assert trade.exit_price == pytest.approx(77)
    assert trade.exit_price not in (100, 40)


def test_exit_timeframe_explicitly_same_as_base_matches_default_behavior():
    df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},
            {"o": 100, "h": 101, "l": 95, "c": 100},
            {"o": 100, "h": 101, "l": 95, "c": 100},
            {"o": 95, "h": 96, "l": 39, "c": 40},
            {"o": 45, "h": 46, "l": 44, "c": 45},
        ]
    )
    default_config = validate_config(_config())
    explicit_config = validate_config(_config(exit_timeframe="day"))

    result_default = run_backtest({"A": df}, default_config)
    result_explicit = run_backtest({"A": df}, explicit_config, exit_data={"A": df})

    assert len(result_default.trades) == len(result_explicit.trades) == 1
    t1, t2 = result_default.trades[0], result_explicit.trades[0]
    assert t1.entry_ts == t2.entry_ts
    assert t1.entry_price == t2.entry_price
    assert t1.exit_ts == t2.exit_ts
    assert t1.exit_price == t2.exit_price
    assert t1.exit_bar_index == t2.exit_bar_index


def test_stop_loss_and_entries_stay_on_base_timeframe_ignoring_finer_intrabar_moves():
    # Base timeframe's own low never comes close to the stop (entry=100,
    # fixed 20% stop => stop=80; base low bottoms out at 95). The finer
    # exit_timeframe frame shows a deep intrabar dip to 50 on day2 -- well
    # through the stop -- but SL/TP is scoped to base-timeframe ticks only,
    # so that dip must NOT trigger a stop-out. The position should instead
    # close via the exit rule once day3's (base-visible-or-not) close < 10.
    base_df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},  # day0: entry signal fires
            {"o": 100, "h": 101, "l": 99, "c": 100},  # day1: entry fills at 100, stop=80
            {"o": 100, "h": 101, "l": 95, "c": 100},  # day2: base low=95, never near stop
            {"o": 100, "h": 101, "l": 95, "c": 100},  # day3
        ]
    )
    exit_df = make_intraday_df(
        [
            [{"o": 100, "h": 101, "l": 99, "c": 100}] * 4,  # day0
            [{"o": 100, "h": 101, "l": 99, "c": 100}] * 4,  # day1
            [
                {"o": 100, "h": 100, "l": 50, "c": 100},  # deep dip well past stop=80
                {"o": 100, "h": 101, "l": 99, "c": 100},  # recovers
                {"o": 100, "h": 101, "l": 99, "c": 100},
                {"o": 100, "h": 101, "l": 99, "c": 100},
            ],
            [{"o": 5, "h": 6, "l": 4, "c": 5}] * 4,  # day3: exit_long (close<10) fires
        ]
    )

    config = validate_config(
        _config(timeframe="day", exit_timeframe="15m", exit_long=EXIT_ON_CLOSE_BELOW_10)
    )
    result = run_backtest({"A": base_df}, config, exit_data={"A": exit_df})

    assert len(result.trades) == 1
    trade = result.trades[0]
    assert trade.exit_reason == "exit_rule"
    assert trade.entry_price == pytest.approx(100)
