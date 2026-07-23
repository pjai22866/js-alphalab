from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.db.models import TIMEFRAMES
from app.engines.risk.schema import RiskConfig

Operator = Literal[
    "crosses_above", "crosses_below", "gt", "lt", "gte", "lte", "eq", "rising", "falling"
]
PriceField = Literal["open", "high", "low", "close", "volume"]
Direction = Literal["long", "short", "both"]

# Ascending granularity: index 0 is finest. Shared by any cross-field check
# comparing two timeframes (exit_timeframe vs timeframe today; htf_filter
# could adopt the same comparator later).
TIMEFRAME_RANK = {tf: i for i, tf in enumerate(TIMEFRAMES)}


def is_finer_or_equal(candidate: str, reference: str) -> bool:
    """True if `candidate` is the same granularity as or finer than `reference`.

    Raises ValueError (not KeyError) if either value isn't a recognized
    timeframe, so callers can surface it as a normal validation error.
    """
    for tf in (candidate, reference):
        if tf not in TIMEFRAME_RANK:
            raise ValueError(f"unknown timeframe '{tf}' -- must be one of {TIMEFRAMES}")
    return TIMEFRAME_RANK[candidate] <= TIMEFRAME_RANK[reference]


class Operand(BaseModel):
    ind: str | None = None
    period: int | None = None
    mult: float | None = None
    source: str | None = None
    field: str | None = None
    price: PriceField | None = None
    const: float | None = None

    @model_validator(mode="after")
    def check_single_kind(self):
        kinds = sum(x is not None for x in (self.ind, self.price, self.const))
        if kinds != 1:
            raise ValueError(
                f"operand must specify exactly one of ind/price/const, got: "
                f"{self.model_dump(exclude_none=True)}"
            )
        return self


class Condition(BaseModel):
    left: Operand
    op: Operator
    right: Operand | None = None
    bars: int | None = None

    @model_validator(mode="after")
    def check_operator_requirements(self):
        if self.op in ("rising", "falling"):
            if not self.bars:
                raise ValueError(f"'{self.op}' requires a 'bars' parameter")
        elif self.right is None:
            raise ValueError(f"'{self.op}' requires a 'right' operand")
        return self


class AnyGroup(BaseModel):
    any: list[Condition]


class RuleGroup(BaseModel):
    all: list[Condition | AnyGroup]


class HTFFilter(BaseModel):
    enabled: bool = False
    timeframe: str | None = None
    all: list[Condition | AnyGroup] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_timeframe_if_enabled(self):
        if self.enabled and not self.timeframe:
            raise ValueError("htf_filter.enabled=true requires a 'timeframe'")
        return self


class DateRange(BaseModel):
    from_: str = Field(alias="from")
    to: str

    model_config = {"populate_by_name": True}


class StrategyConfig(BaseModel):
    name: str
    version: int = 1
    universe: str = "nifty500"
    timeframe: str
    exit_timeframe: str | None = None
    date_range: DateRange
    direction: Direction
    entry_long: RuleGroup | None = None
    exit_long: RuleGroup | None = None
    entry_short: RuleGroup | None = None
    exit_short: RuleGroup | None = None
    htf_filter: HTFFilter = Field(default_factory=HTFFilter)
    risk: RiskConfig | None = None

    @model_validator(mode="after")
    def check_direction_rules(self):
        if self.direction in ("long", "both") and self.entry_long is None:
            raise ValueError(f"direction='{self.direction}' requires 'entry_long' rules")
        if self.direction in ("short", "both") and self.entry_short is None:
            raise ValueError(
                f"direction='{self.direction}' requires explicit 'entry_short' rules "
                "(D031: never auto-mirrored from entry_long)"
            )
        if self.htf_filter.enabled and self.htf_filter.timeframe == self.timeframe:
            raise ValueError("htf_filter.timeframe must differ from the base timeframe")
        return self

    @model_validator(mode="after")
    def check_exit_timeframe_granularity(self):
        if self.exit_timeframe is None or self.exit_timeframe == self.timeframe:
            return self
        if not is_finer_or_equal(self.exit_timeframe, self.timeframe):
            raise ValueError(
                f"exit_timeframe ('{self.exit_timeframe}') must be equal to or "
                f"finer-grained than timeframe ('{self.timeframe}') -- "
                f"e.g. entry on '1h' with exit on '15m' is valid, the reverse is not"
            )
        return self


def validate_config(config: dict) -> StrategyConfig:
    return StrategyConfig.model_validate(config)
