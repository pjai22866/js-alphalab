from typing import Literal

from pydantic import BaseModel, Field, model_validator


class StopConfig(BaseModel):
    type: Literal["fixed", "atr", "swing"]
    pct: float | None = None  # fixed
    period: int | None = None  # atr period or swing lookback N
    mult: float | None = None  # atr
    buffer_pct: float | None = None  # swing

    @model_validator(mode="after")
    def check_fields_for_type(self):
        if self.type == "fixed" and self.pct is None:
            raise ValueError("stop.type='fixed' requires 'pct'")
        if self.type == "atr" and (self.period is None or self.mult is None):
            raise ValueError("stop.type='atr' requires 'period' and 'mult'")
        if self.type == "swing" and self.buffer_pct is None:
            raise ValueError("stop.type='swing' requires 'buffer_pct'")
        return self


class TargetConfig(BaseModel):
    type: Literal["rr"] = "rr"
    ratio: float


class TrailingConfig(BaseModel):
    enabled: bool = False
    period: int | None = None
    mult: float | None = None
    activate_after_1r: bool = False

    @model_validator(mode="after")
    def check_fields_if_enabled(self):
        if self.enabled and (self.period is None or self.mult is None):
            raise ValueError("trailing.enabled=true requires 'period' and 'mult'")
        return self


class SizingConfig(BaseModel):
    type: Literal["risk_pct"] = "risk_pct"
    value: float


class RiskConfig(BaseModel):
    stop: StopConfig
    target: TargetConfig
    trailing: TrailingConfig = Field(default_factory=TrailingConfig)
    sizing: SizingConfig
    capital: float
    commission_pct: float = 0.0
    slippage_pct: float = 0.0
    max_open_positions: int = 10
    cooldown_bars: int = 0
