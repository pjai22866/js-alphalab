from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.engines.risk.schema import RiskConfig

Operator = Literal[
    "crosses_above", "crosses_below", "gt", "lt", "gte", "lte", "eq", "rising", "falling"
]
PriceField = Literal["open", "high", "low", "close", "volume"]
Direction = Literal["long", "short", "both"]


class Operand(BaseModel):
    ind: str | None = None
    period: int | None = None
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


def validate_config(config: dict) -> StrategyConfig:
    return StrategyConfig.model_validate(config)
