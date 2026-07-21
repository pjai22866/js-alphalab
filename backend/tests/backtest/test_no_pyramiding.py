from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import base_config_dict, make_df


def test_only_one_position_per_symbol_despite_signal_firing_every_bar():
    # entry condition (close > 0) is true on every single bar -- must not pyramid (D037)
    bars = [{"o": 100 + i, "h": 101 + i, "l": 99 + i, "c": 100 + i} for i in range(15)]
    df = make_df(bars)

    config = validate_config(base_config_dict())
    result = run_backtest({"A": df}, config)

    # never opened a second position while one was already open
    assert len(result.trades) <= 1
