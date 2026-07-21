import pytest

from app.engines.backtest.engine import run_backtest
from app.engines.strategy.evaluator import generate_signals
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import make_df

EMA_CROSS_ENTRY = {
    "all": [
        {
            "left": {"ind": "ema", "period": 3},
            "op": "crosses_above",
            "right": {"ind": "ema", "period": 6},
        }
    ]
}


def test_no_entries_fire_before_indicator_warmup_completes():
    # flat prices for a while (both EMAs NaN until bar5 seeds), then a clean uptrend
    bars = [{"o": 100, "h": 101, "l": 99, "c": 100} for _ in range(8)]
    bars += [
        {"o": 100 + i * 3, "h": 102 + i * 3, "l": 99 + i * 3, "c": 101 + i * 3} for i in range(1, 6)
    ]
    df = make_df(bars)

    config_dict = {
        "name": "test",
        "timeframe": "day",
        "date_range": {"from": "2024-01-01", "to": "2024-12-31"},
        "direction": "long",
        "entry_long": EMA_CROSS_ENTRY,
        "risk": {
            "stop": {"type": "fixed", "pct": 50},
            "target": {"type": "rr", "ratio": 100},
            "sizing": {"type": "risk_pct", "value": 1.0},
            "capital": 1_000_000,
            "commission_pct": 0,
            "slippage_pct": 0,
            "max_open_positions": 10,
        },
    }
    config = validate_config(config_dict)

    signals = generate_signals(df, config)
    assert signals["warmup_skipped"] > 0
    first_signal_idx = signals["entry_long"][signals["entry_long"]].index.min()
    assert first_signal_idx is not None and first_signal_idx >= signals["warmup_skipped"]

    result = run_backtest({"A": df}, config)

    # The position stays open through the end of this synthetic data (never stopped
    # out, no exit rule) -- so we confirm entry timing via equity, not a completed
    # Trade record: equity must stay exactly at capital for every day strictly before
    # the entry, and diverge starting exactly on the entry day (never earlier).
    expected_entry_date = df["ts"].iloc[first_signal_idx + 1].date()
    equity_by_date = {ep["date"]: ep["equity"] for ep in result.equity_points}

    for d, equity in equity_by_date.items():
        if d < expected_entry_date:
            assert equity == pytest.approx(1_000_000), f"equity changed before entry on {d}"

    assert equity_by_date[expected_entry_date] != pytest.approx(1_000_000)
