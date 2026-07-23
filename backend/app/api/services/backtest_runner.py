import math
from datetime import date, datetime

import pandas as pd

from app.api.services.data_loader import load_candle_data
from app.db.base import SessionLocal
from app.db.models import BacktestRun, EquityPoint
from app.db.models import Trade as TradeRow
from app.db.models import Symbol
from app.engines.analytics.summary import compute_all_metrics
from app.engines.backtest.engine import run_backtest
from app.engines.strategy.schema import validate_config


def sanitize_for_json(value):
    """Makes an analytics/metrics structure safe for JSONB storage and JSON
    responses: float('inf')/-inf/nan (Postgres JSONB and strict JSON both
    reject bare Infinity/NaN tokens) become sentinel strings; date/Timestamp
    and numpy scalars become native JSON-safe types. Applied once, at the
    point metrics are computed -- everything downstream just reads it back.
    """
    if isinstance(value, dict):
        return {k: sanitize_for_json(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [sanitize_for_json(v) for v in value]
    if isinstance(value, float):
        if math.isinf(value):
            return "Infinity" if value > 0 else "-Infinity"
        if math.isnan(value):
            return "NaN"
        return value
    if isinstance(value, (date, datetime, pd.Timestamp)):
        return value.isoformat()
    if hasattr(value, "item"):  # numpy scalar (np.float64, np.int64, ...)
        return value.item()
    return value


def run_backtest_job(run_id: int) -> None:
    db = SessionLocal()
    try:
        run = db.get(BacktestRun, run_id)
        if run is None:
            return

        run.status = "running"
        run.progress_pct = 0
        db.commit()

        config = validate_config(run.config_snapshot)

        symbol_data = load_candle_data(
            db, config.timeframe, config.date_range.from_, config.date_range.to
        )
        htf_data = None
        if config.htf_filter.enabled:
            htf_data = load_candle_data(
                db, config.htf_filter.timeframe, config.date_range.from_, config.date_range.to
            )
        exit_data = None
        if config.exit_timeframe is not None and config.exit_timeframe != config.timeframe:
            exit_data = load_candle_data(
                db, config.exit_timeframe, config.date_range.from_, config.date_range.to
            )

        def on_progress(pct: int) -> None:
            run.progress_pct = pct
            db.commit()

        result = run_backtest(symbol_data, config, htf_data, exit_data, on_progress=on_progress)

        metrics = compute_all_metrics(
            result.equity_points, result.trades, config.risk.capital,
            rf_annual=0.0, direction=config.direction,
        )
        metrics = sanitize_for_json(metrics)

        symbol_ids = {s.symbol: s.id for s in db.query(Symbol).all()}

        for trade in result.trades:
            db.add(
                TradeRow(
                    run_id=run.id,
                    symbol_id=symbol_ids[trade.symbol],
                    direction=trade.direction,
                    entry_ts=trade.entry_ts,
                    entry_price=trade.entry_price,
                    exit_ts=trade.exit_ts,
                    exit_price=trade.exit_price,
                    pnl=trade.pnl,
                    r_multiple=trade.r_multiple,
                    exit_reason=trade.exit_reason,
                    entry_snapshot=sanitize_for_json(trade.entry_snapshot),
                )
            )

        dd_by_date = {p["date"]: p["drawdown_pct"] for p in metrics["underwater_curve"]}
        for point in result.equity_points:
            db.add(
                EquityPoint(
                    run_id=run.id,
                    date=point["date"],
                    equity=point["equity"],
                    drawdown_pct=dd_by_date.get(point["date"].isoformat(), 0.0),
                )
            )

        run.status = "completed"
        run.progress_pct = 100
        run.metrics = metrics
        run.sharpe = metrics.get("sharpe")
        run.net_pnl_pct = metrics.get("net_pnl_pct")
        run.max_dd_pct = metrics.get("max_dd_pct")
        db.commit()

    except Exception as exc:
        db.rollback()
        run = db.get(BacktestRun, run_id)
        if run is not None:
            run.status = "failed"
            run.metrics = {"error": str(exc)}
            db.commit()
    finally:
        db.close()
