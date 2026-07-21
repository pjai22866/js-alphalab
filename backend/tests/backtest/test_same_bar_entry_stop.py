import pytest

from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import base_config_dict, make_df


def test_same_bar_entry_and_stop_out_allowed():
    df = make_df(
        [
            {"o": 100, "h": 101, "l": 99, "c": 100},  # bar0: signal fires
            {"o": 100, "h": 101, "l": 94, "c": 96},  # bar1: entry fills at 100 (stop=95); SAME bar low=94<=95
        ]
    )
    config = validate_config(base_config_dict())
    result = run_backtest({"A": df}, config)

    assert len(result.trades) == 1
    trade = result.trades[0]
    assert trade.entry_ts == trade.exit_ts == df["ts"].iloc[1]
    assert trade.exit_reason == "sl"
    assert trade.exit_price == pytest.approx(95)  # not gapped (open=100 > 95), fills at stop price
