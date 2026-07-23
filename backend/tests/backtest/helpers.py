from zoneinfo import ZoneInfo

import pandas as pd

IST = ZoneInfo("Asia/Kolkata")


def make_df(bars: list[dict]) -> pd.DataFrame:
    """bars: list of dicts with keys o,h,l,c,v. Generates sequential daily
    bar-open timestamps at 09:15 IST starting 2024-01-01 (skips no calendar
    logic -- just sequential days, fine for synthetic engine tests)."""
    rows = []
    start = pd.Timestamp("2024-01-01", tz=IST).replace(hour=9, minute=15)
    for i, bar in enumerate(bars):
        rows.append(
            {
                "ts": start + pd.Timedelta(days=i),
                "open": bar["o"],
                "high": bar["h"],
                "low": bar["l"],
                "close": bar["c"],
                "volume": bar.get("v", 1000),
            }
        )
    return pd.DataFrame(rows)


def make_intraday_df(day_bars: list[list[dict]]) -> pd.DataFrame:
    """day_bars: list of days, each a list of {o,h,l,c,v} sub-bar dicts for
    that day. Sub-bars within a day are spaced one hour apart starting at
    09:15 IST -- gives full control over a finer (exit_timeframe-style) frame
    that shares the same calendar as make_df's one-bar-per-day frame."""
    rows = []
    day_start = pd.Timestamp("2024-01-01", tz=IST).replace(hour=9, minute=15)
    for day_i, bars in enumerate(day_bars):
        for hour_i, bar in enumerate(bars):
            rows.append(
                {
                    "ts": day_start + pd.Timedelta(days=day_i, hours=hour_i),
                    "open": bar["o"],
                    "high": bar["h"],
                    "low": bar["l"],
                    "close": bar["c"],
                    "volume": bar.get("v", 1000),
                }
            )
    return pd.DataFrame(rows)


ALWAYS_TRUE_ENTRY_LONG = {
    "all": [{"left": {"price": "close"}, "op": "gt", "right": {"const": 0}}]
}


def base_config_dict(**overrides) -> dict:
    config = {
        "name": "test",
        "timeframe": "day",
        "date_range": {"from": "2024-01-01", "to": "2024-12-31"},
        "direction": "long",
        "entry_long": ALWAYS_TRUE_ENTRY_LONG,
        "risk": {
            "stop": {"type": "fixed", "pct": 5},
            "target": {"type": "rr", "ratio": 100},
            "sizing": {"type": "risk_pct", "value": 1.0},
            "capital": 1_000_000,
            "commission_pct": 0,
            "slippage_pct": 0,
            "max_open_positions": 10,
        },
    }
    config.update(overrides)
    return config
