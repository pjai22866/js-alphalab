import pytest

from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import base_config_dict, make_df


def test_gap_through_stop_fills_at_open_not_stop_price():
    df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},  # bar0: signal fires on close
            {"o": 100, "h": 102, "l": 98, "c": 100},  # bar1: entry fills at open=100, stop=95, no touch
            {"o": 90, "h": 91, "l": 88, "c": 89},  # bar2: gaps through stop (open=90 <= 95)
        ]
    )
    config = validate_config(base_config_dict())
    result = run_backtest({"A": df}, config)

    assert len(result.trades) == 1
    trade = result.trades[0]
    assert trade.entry_price == pytest.approx(100)
    assert trade.exit_reason == "sl"
    assert trade.exit_price == pytest.approx(90)  # actual open, not the stop price (95)
    assert trade.pnl < -0.05 * trade.qty * 100  # loss exceeds 1R, shown honestly
