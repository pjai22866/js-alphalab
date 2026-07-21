import pytest

from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import base_config_dict, make_df


def test_both_sl_and_tp_touched_same_bar_sl_wins():
    df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},  # bar0: signal fires
            {"o": 100, "h": 102, "l": 98, "c": 100},  # bar1: entry fills at open=100, stop=95, target=115
            {"o": 100, "h": 120, "l": 90, "c": 95},  # bar2: both stop (low<=95) and target (high>=115) touched
        ]
    )
    config = validate_config(base_config_dict(risk={
        "stop": {"type": "fixed", "pct": 5},
        "target": {"type": "rr", "ratio": 3},
        "sizing": {"type": "risk_pct", "value": 1.0},
        "capital": 1_000_000,
        "commission_pct": 0,
        "slippage_pct": 0,
        "max_open_positions": 10,
    }))
    result = run_backtest({"A": df}, config)

    assert len(result.trades) == 1
    trade = result.trades[0]
    assert trade.exit_reason == "sl"
    assert trade.both_touched_bar is True
    assert trade.exit_price == pytest.approx(95)  # stop price, not gapped, not the target
