from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class StrategyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    config: dict
    version: int
    is_archived: bool
    created_at: datetime
    updated_at: datetime


class RunTriggerOut(BaseModel):
    run_id: int
    status: str


class RunStatusOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    progress_pct: int


class RunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    strategy_id: int
    status: str
    progress_pct: int
    config_snapshot: dict
    metrics: dict[str, Any] | None
    sharpe: float | None
    net_pnl_pct: float | None
    max_dd_pct: float | None
    created_at: datetime
    updated_at: datetime


class TradeOut(BaseModel):
    id: int
    run_id: int
    symbol: str
    direction: str
    entry_ts: datetime
    entry_price: float
    exit_ts: datetime | None
    exit_price: float | None
    pnl: float | None
    r_multiple: float | None
    exit_reason: str | None
    entry_snapshot: dict | None


class DataJobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    job_type: str
    timeframe: str | None
    status: str
    checkpoint: dict | None
    stats: dict | None
    created_at: datetime
    updated_at: datetime
