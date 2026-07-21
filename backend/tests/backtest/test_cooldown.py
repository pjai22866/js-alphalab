from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import base_config_dict, make_df


def test_no_reentry_until_cooldown_bars_elapsed():
    df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},  # bar0: signal fires
            {"o": 100, "h": 101, "l": 96, "c": 100},  # bar1: entry #1 fills at 100, stop=95, no touch
            {"o": 90, "h": 91, "l": 88, "c": 90},  # bar2: gap through stop -> exit #1, last_exit=bar2
            {"o": 90, "h": 91, "l": 89, "c": 90},  # bar3: cooldown, diff=1<=3, blocked
            {"o": 90, "h": 91, "l": 89, "c": 90},  # bar4: diff=2<=3, blocked
            {"o": 90, "h": 91, "l": 89, "c": 90},  # bar5: diff=3<=3, blocked
            {"o": 90, "h": 91, "l": 89, "c": 90},  # bar6: diff=4>3, allowed -> queue entry #2
            {"o": 90, "h": 92, "l": 89, "c": 90},  # bar7: entry #2 fills at open=90, stop=85.5, no touch
            {"o": 90, "h": 91, "l": 87, "c": 89},  # bar8: still no touch (low=87>85.5)
            {"o": 80, "h": 81, "l": 78, "c": 79},  # bar9: gap through stop -> exit #2
        ]
    )
    config = validate_config(base_config_dict(risk={
        "stop": {"type": "fixed", "pct": 5},
        "target": {"type": "rr", "ratio": 100},
        "sizing": {"type": "risk_pct", "value": 1.0},
        "capital": 1_000_000,
        "commission_pct": 0,
        "slippage_pct": 0,
        "max_open_positions": 10,
        "cooldown_bars": 3,
    }))
    result = run_backtest({"A": df}, config)

    assert len(result.trades) == 2
    first_trade, second_trade = result.trades
    assert first_trade.exit_ts == df["ts"].iloc[2]
    # re-entry must happen at bar7 (first eligible bar after cooldown), not any earlier bar
    assert second_trade.entry_ts == df["ts"].iloc[7]
