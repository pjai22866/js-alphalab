from datetime import date

from app.engines.strategy.schema import validate_config
from app.engines.strategy.evaluator import evaluate_htf_filter, generate_signals

# Confirmed discriminating case: same-day HTF condition (False) differs from the
# previous day's (True). If the hourly bars on this date show the previous day's
# value, the "last closed candle only" rule (D019) holds; if they showed the
# same-day value instead, that would be a lookahead bug.
DISCRIMINATING_DAY = date(2023, 8, 25)


def _htf_config():
    return validate_config(
        {
            "name": "HTF lookahead test",
            "timeframe": "1h",
            "date_range": {"from": "2023-07-24", "to": "2026-07-21"},
            "direction": "long",
            "entry_long": {
                "all": [{"left": {"price": "close"}, "op": "gt", "right": {"const": 0}}]
            },
            "htf_filters": [
                {
                    "timeframe": "day",
                    "all": [{"left": {"ind": "ema", "period": 5}, "op": "rising", "bars": 2}],
                }
            ],
        }
    )


def test_htf_gate_uses_previous_closed_bar_not_same_day(three60one_daily, three60one_1h):
    config = _htf_config()
    gate = evaluate_htf_filter(three60one_1h, three60one_daily, config.htf_filters[0])

    hourly_mask = three60one_1h["ts"].dt.date == DISCRIMINATING_DAY
    hourly_gate_values = gate[hourly_mask]

    assert len(hourly_gate_values) > 0
    # All hourly bars that day must show the PREVIOUS day's (True) gate value,
    # never the same day's own (False) value -- proving no lookahead.
    assert hourly_gate_values.all()


def test_no_htf_filters_configured_leaves_entries_ungated(three60one_1h):
    config = validate_config(
        {
            "name": "no htf",
            "timeframe": "1h",
            "date_range": {"from": "2023-07-24", "to": "2026-07-21"},
            "direction": "long",
            "entry_long": {
                "all": [{"left": {"price": "close"}, "op": "gt", "right": {"const": 0}}]
            },
        }
    )
    assert config.htf_filters == []
    signals = generate_signals(three60one_1h, config)
    # entry_long is "close > 0" (always true) with no HTF gate -- every bar
    # should fire, proving an empty htf_filters list doesn't block anything.
    assert signals["entry_long"].all()
