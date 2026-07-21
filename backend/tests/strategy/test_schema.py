import pytest
from pydantic import ValidationError

from app.engines.strategy.schema import validate_config

BASE = {
    "name": "test",
    "timeframe": "day",
    "date_range": {"from": "2023-01-01", "to": "2026-01-01"},
}


def test_valid_long_config():
    config = validate_config(
        {
            **BASE,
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
        }
    )
    assert config.direction == "long"


def test_direction_long_requires_entry_long():
    with pytest.raises(ValidationError, match="requires 'entry_long'"):
        validate_config({**BASE, "direction": "long"})


def test_direction_short_requires_explicit_entry_short():
    with pytest.raises(ValidationError, match="D031"):
        validate_config(
            {
                **BASE,
                "direction": "short",
                "entry_long": {
                    "all": [{"left": {"price": "close"}, "op": "gt", "right": {"const": 0}}]
                },
            }
        )


def test_operand_requires_exactly_one_kind():
    with pytest.raises(ValidationError, match="exactly one of"):
        validate_config(
            {
                **BASE,
                "direction": "long",
                "entry_long": {
                    "all": [
                        {
                            "left": {"ind": "ema", "period": 20, "price": "close"},
                            "op": "gt",
                            "right": {"const": 0},
                        }
                    ]
                },
            }
        )


def test_rising_requires_bars():
    with pytest.raises(ValidationError, match="requires a 'bars'"):
        validate_config(
            {
                **BASE,
                "direction": "long",
                "entry_long": {
                    "all": [{"left": {"ind": "ema", "period": 50}, "op": "rising"}]
                },
            }
        )


def test_comparison_operator_requires_right():
    with pytest.raises(ValidationError, match="requires a 'right'"):
        validate_config(
            {
                **BASE,
                "direction": "long",
                "entry_long": {"all": [{"left": {"ind": "ema", "period": 50}, "op": "gt"}]},
            }
        )


def test_any_group_cannot_nest_another_any_group():
    with pytest.raises(ValidationError):
        validate_config(
            {
                **BASE,
                "direction": "long",
                "entry_long": {
                    "all": [
                        {
                            "any": [
                                {
                                    "any": [
                                        {
                                            "left": {"price": "close"},
                                            "op": "gt",
                                            "right": {"const": 0},
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                },
            }
        )


def test_htf_filter_requires_different_timeframe():
    with pytest.raises(ValidationError, match="must differ"):
        validate_config(
            {
                **BASE,
                "direction": "long",
                "entry_long": {
                    "all": [{"left": {"price": "close"}, "op": "gt", "right": {"const": 0}}]
                },
                "htf_filter": {
                    "enabled": True,
                    "timeframe": "day",
                    "all": [{"left": {"ind": "ema", "period": 50}, "op": "rising", "bars": 3}],
                },
            }
        )
