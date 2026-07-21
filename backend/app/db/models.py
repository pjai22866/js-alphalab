from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    PrimaryKeyConstraint,
    String,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB

from app.db.base import Base

ASSET_CLASSES = ("equity", "option", "future", "crypto", "forex", "commodity")
TIMEFRAMES = ("15m", "30m", "1h", "day")
DIRECTIONS = ("long", "short")
RUN_STATUSES = ("pending", "running", "completed", "failed")
JOB_STATUSES = ("pending", "running", "completed", "failed", "paused")


class Symbol(Base):
    __tablename__ = "symbols"

    id = Column(Integer, primary_key=True)
    symbol = Column(String(50), nullable=False, unique=True)
    name = Column(String(200), nullable=False)
    yf_ticker = Column(String(50), nullable=True)
    upstox_key = Column(String(100), nullable=True)
    asset_class = Column(String(20), nullable=False, server_default="equity")
    contract_spec = Column(JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    __table_args__ = (
        CheckConstraint(f"asset_class IN {ASSET_CLASSES}", name="ck_symbols_asset_class"),
    )


class Candle(Base):
    __tablename__ = "candles"

    symbol_id = Column(Integer, ForeignKey("symbols.id"), nullable=False)
    timeframe = Column(String(10), nullable=False)
    ts = Column(DateTime(timezone=True), nullable=False)
    open = Column(Numeric(14, 4), nullable=False)
    high = Column(Numeric(14, 4), nullable=False)
    low = Column(Numeric(14, 4), nullable=False)
    close = Column(Numeric(14, 4), nullable=False)
    volume = Column(BigInteger, nullable=False)

    __table_args__ = (
        PrimaryKeyConstraint("symbol_id", "timeframe", "ts"),
        CheckConstraint(f"timeframe IN {TIMEFRAMES}", name="ck_candles_timeframe"),
        CheckConstraint("high >= low", name="ck_candles_high_ge_low"),
        CheckConstraint(
            "open >= 0 AND high >= 0 AND low >= 0 AND close >= 0 AND volume >= 0",
            name="ck_candles_non_negative",
        ),
        {"postgresql_partition_by": "LIST (timeframe)"},
    )


class Strategy(Base):
    __tablename__ = "strategies"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    config = Column(JSONB, nullable=False)
    version = Column(Integer, nullable=False, server_default="1")
    is_archived = Column(Boolean, nullable=False, server_default="false")
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class BacktestRun(Base):
    __tablename__ = "backtest_runs"

    id = Column(Integer, primary_key=True)
    strategy_id = Column(Integer, ForeignKey("strategies.id"), nullable=False)
    config_snapshot = Column(JSONB, nullable=False)
    status = Column(String(20), nullable=False, server_default="pending")
    progress_pct = Column(Integer, nullable=False, server_default="0")
    metrics = Column(JSONB, nullable=True)
    sharpe = Column(Numeric(10, 4), nullable=True)
    net_pnl_pct = Column(Numeric(10, 4), nullable=True)
    max_dd_pct = Column(Numeric(10, 4), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    __table_args__ = (
        CheckConstraint(f"status IN {RUN_STATUSES}", name="ck_backtest_runs_status"),
        Index("ix_backtest_runs_strategy_created", "strategy_id", "created_at"),
        Index("ix_backtest_runs_sharpe", "sharpe"),
    )


class Trade(Base):
    __tablename__ = "trades"

    id = Column(Integer, primary_key=True)
    run_id = Column(
        Integer, ForeignKey("backtest_runs.id", ondelete="CASCADE"), nullable=False
    )
    symbol_id = Column(Integer, ForeignKey("symbols.id"), nullable=False)
    direction = Column(String(10), nullable=False)
    entry_ts = Column(DateTime(timezone=True), nullable=False)
    entry_price = Column(Numeric(14, 4), nullable=False)
    exit_ts = Column(DateTime(timezone=True), nullable=True)
    exit_price = Column(Numeric(14, 4), nullable=True)
    pnl = Column(Numeric(14, 4), nullable=True)
    r_multiple = Column(Numeric(10, 4), nullable=True)
    exit_reason = Column(String(30), nullable=True)
    entry_snapshot = Column(JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    __table_args__ = (
        CheckConstraint(f"direction IN {DIRECTIONS}", name="ck_trades_direction"),
        Index("ix_trades_run_id", "run_id"),
        Index("ix_trades_symbol_entry_ts", "symbol_id", "entry_ts"),
    )


class EquityPoint(Base):
    __tablename__ = "equity_points"

    id = Column(Integer, primary_key=True)
    run_id = Column(
        Integer, ForeignKey("backtest_runs.id", ondelete="CASCADE"), nullable=False
    )
    date = Column(Date, nullable=False)
    equity = Column(Numeric(14, 4), nullable=False)
    drawdown_pct = Column(Numeric(10, 4), nullable=False)

    __table_args__ = (Index("ix_equity_points_run_date", "run_id", "date"),)


class DataJob(Base):
    __tablename__ = "data_jobs"

    id = Column(Integer, primary_key=True)
    job_type = Column(String(30), nullable=False)
    timeframe = Column(String(10), nullable=True)
    status = Column(String(20), nullable=False, server_default="pending")
    checkpoint = Column(JSONB, nullable=True)
    stats = Column(JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    __table_args__ = (
        CheckConstraint(f"status IN {JOB_STATUSES}", name="ck_data_jobs_status"),
    )


class Setting(Base):
    __tablename__ = "settings"

    key = Column(String(100), primary_key=True)
    value = Column(JSONB, nullable=True)
    updated_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )
