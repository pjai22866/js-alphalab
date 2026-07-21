import pytest

from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import base_config_dict, make_df


def test_trailing_stop_exit_reason_distinguishes_from_plain_sl():
    # ATR(3) seed = mean(TR[0,1,2]) = mean(3,3,9) = 5 (hand-computed from these bars)
    # trailing (mult=1) after bar2's big up-move: extreme=110, candidate=110-1*5=105, stop=max(50.5,105)=105
    # bar3 low=100 <= 105 -> trailing stop hit at fill=105 (not gapped, open=108>105)
    df = make_df(
        [
            {"o": 100, "h": 102, "l": 99, "c": 101},  # bar0: entry signal fires; ATR warmup
            {"o": 101, "h": 103, "l": 100, "c": 102},  # bar1: entry fills at 101, fixed stop=50.5 (very wide)
            {"o": 102, "h": 110, "l": 101, "c": 108},  # bar2: big up move; ATR(3) valid; trailing activates -> stop=105
            {"o": 108, "h": 109, "l": 100, "c": 101},  # bar3: low=100 <= trailing stop 105 -> exit
        ]
    )
    config = validate_config(base_config_dict(risk={
        "stop": {"type": "fixed", "pct": 50},
        "target": {"type": "rr", "ratio": 100},
        "trailing": {"enabled": True, "period": 3, "mult": 1.0, "activate_after_1r": False},
        "sizing": {"type": "risk_pct", "value": 1.0},
        "capital": 1_000_000,
        "commission_pct": 0,
        "slippage_pct": 0,
        "max_open_positions": 10,
    }))
    result = run_backtest({"A": df}, config)

    assert len(result.trades) == 1
    trade = result.trades[0]
    assert trade.exit_reason == "trailing_stop"
    assert trade.exit_price == pytest.approx(105)
    assert trade.exit_ts == df["ts"].iloc[3]
