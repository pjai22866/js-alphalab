from datetime import date

from app.engines.strategy.schema import validate_config
from app.engines.strategy.evaluator import generate_signals

# Confirmed against real chart data (RELIANCE daily) -- see conversation record.
CONFIRMED_ENTRY_DATES = [
    date(2023, 12, 5),
    date(2024, 5, 24),
    date(2024, 6, 7),
    date(2024, 8, 29),
    date(2025, 3, 25),
    date(2025, 4, 22),
    date(2025, 10, 21),
    date(2026, 5, 6),
]
CONFIRMED_EXIT_DATES = [
    date(2024, 5, 10),
    date(2024, 6, 6),
    date(2024, 8, 8),
    date(2024, 9, 9),
    date(2025, 4, 7),
    date(2025, 8, 1),
    date(2026, 1, 15),
    date(2026, 5, 13),
]


def _ema_cross_config():
    return validate_config(
        {
            "name": "EMA20 x EMA50 test",
            "timeframe": "day",
            "date_range": {"from": "2023-07-24", "to": "2026-07-20"},
            "direction": "long",
            "entry_long": {
                "all": [
                    {
                        "left": {"ind": "ema", "period": 20},
                        "op": "crosses_above",
                        "right": {"ind": "ema", "period": 50},
                    }
                ]
            },
            "exit_long": {
                "all": [
                    {
                        "left": {"ind": "ema", "period": 20},
                        "op": "crosses_below",
                        "right": {"ind": "ema", "period": 50},
                    }
                ]
            },
        }
    )


def test_ema_crossover_entry_dates_match_confirmed(reliance_daily):
    config = _ema_cross_config()
    signals = generate_signals(reliance_daily, config)

    entry_dates = reliance_daily.loc[signals["entry_long"], "ts"].dt.date.tolist()
    exit_dates = reliance_daily.loc[signals["exit_long"], "ts"].dt.date.tolist()

    assert entry_dates == CONFIRMED_ENTRY_DATES
    assert exit_dates == CONFIRMED_EXIT_DATES


def test_warmup_skipped_matches_ema50_seed_length(reliance_daily):
    config = _ema_cross_config()
    signals = generate_signals(reliance_daily, config)
    # ema_50 seeds at index 49 (SMA of first 50 bars) -> bars 0..48 are NaN warmup
    assert signals["warmup_skipped"] == 49
