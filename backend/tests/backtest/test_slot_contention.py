from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config
from tests.backtest.helpers import make_df

# Entry condition only fires once both symbols' close crosses above 75 (bar 21),
# well past the 20-day turnover rolling window's warmup -- so the D036 ranking
# uses real turnover data, not an accidental NaN/alphabetical fallback.
ENTRY_ON_75_CROSS = {
    "all": [{"left": {"price": "close"}, "op": "gt", "right": {"const": 75}}]
}


def _make_bars(volume: int) -> list[dict]:
    bars = [{"o": 50, "h": 51, "l": 49, "c": 50, "v": volume} for _ in range(21)]
    bars.append({"o": 50, "h": 100, "l": 49, "c": 100, "v": volume})  # bar21: crosses above 75
    bars.append({"o": 100, "h": 101, "l": 99, "c": 100, "v": volume})  # bar22: fill bar, stop=95, no touch
    bars.append({"o": 98, "h": 99, "l": 94, "c": 95, "v": volume})  # bar23: low=94<=95 -> stop exit
    return bars


def test_slot_contention_ranks_by_20d_turnover_descending():
    high_vol_df = make_df(_make_bars(volume=100_000))
    low_vol_df = make_df(_make_bars(volume=100))

    config_dict = {
        "name": "test",
        "timeframe": "day",
        "date_range": {"from": "2024-01-01", "to": "2024-12-31"},
        "direction": "long",
        "entry_long": ENTRY_ON_75_CROSS,
        "risk": {
            "stop": {"type": "fixed", "pct": 5},
            "target": {"type": "rr", "ratio": 100},
            "sizing": {"type": "risk_pct", "value": 1.0},
            "capital": 1_000_000,
            "commission_pct": 0,
            "slippage_pct": 0,
            "max_open_positions": 1,  # only one slot -- forces contention
        },
    }
    config = validate_config(config_dict)

    result = run_backtest({"HIGHVOL": high_vol_df, "LOWVOL": low_vol_df}, config)

    assert len(result.trades) == 1
    assert result.trades[0].symbol == "HIGHVOL"

    # LOWVOL's entry condition stays true for two consecutive bars (same as HIGHVOL's),
    # so it correctly gets skipped every time it retries while HIGHVOL holds the only slot.
    assert len(result.skipped_signals) >= 1
    assert all(s["symbol"] == "LOWVOL" for s in result.skipped_signals)
    assert all(s["reason"] == "skipped: no slot" for s in result.skipped_signals)
