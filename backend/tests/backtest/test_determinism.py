from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import base_config_dict, make_df


def test_same_config_and_data_produces_identical_trades():
    df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},
            {"o": 100, "h": 102, "l": 98, "c": 100},
            {"o": 90, "h": 91, "l": 88, "c": 89},
        ]
    )
    config = validate_config(base_config_dict())

    result1 = run_backtest({"A": df.copy()}, config)
    result2 = run_backtest({"A": df.copy()}, config)

    def _as_tuple(trade):
        return (
            trade.symbol, trade.direction, trade.entry_ts, trade.entry_price,
            trade.exit_ts, trade.exit_price, trade.qty, trade.pnl, trade.r_multiple,
            trade.exit_reason, trade.both_touched_bar,
        )

    assert [_as_tuple(t) for t in result1.trades] == [_as_tuple(t) for t in result2.trades]
