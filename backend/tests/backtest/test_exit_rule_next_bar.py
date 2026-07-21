import pytest

from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import make_df

EXIT_ON_CLOSE_BELOW_50 = {
    "all": [{"left": {"price": "close"}, "op": "lt", "right": {"const": 50}}]
}


def test_exit_rule_fills_at_next_bar_open_not_same_close():
    df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},  # bar0: entry signal fires
            {"o": 100, "h": 101, "l": 95, "c": 100},  # bar1: entry fills at 100, stop=30, no touch
            {"o": 100, "h": 101, "l": 95, "c": 100},  # bar2: exit rule not yet true
            {"o": 95, "h": 96, "l": 39, "c": 40},  # bar3: close<50 -> exit rule fires (queued); low=39>stop=30
            {"o": 45, "h": 46, "l": 44, "c": 45},  # bar4: exit FILLS here at open=45
        ]
    )
    config_dict = {
        "name": "test",
        "timeframe": "day",
        "date_range": {"from": "2024-01-01", "to": "2024-12-31"},
        "direction": "long",
        "entry_long": {"all": [{"left": {"price": "close"}, "op": "gt", "right": {"const": 0}}]},
        "exit_long": EXIT_ON_CLOSE_BELOW_50,
        "risk": {
            "stop": {"type": "fixed", "pct": 70},
            "target": {"type": "rr", "ratio": 1},
            "sizing": {"type": "risk_pct", "value": 1.0},
            "capital": 1_000_000,
            "commission_pct": 0,
            "slippage_pct": 0,
            "max_open_positions": 10,
        },
    }
    config = validate_config(config_dict)
    result = run_backtest({"A": df}, config)

    assert len(result.trades) == 1
    trade = result.trades[0]
    assert trade.exit_reason == "exit_rule"
    assert trade.exit_ts == df["ts"].iloc[4]
    assert trade.exit_price == pytest.approx(45)
