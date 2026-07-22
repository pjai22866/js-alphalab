from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.schemas import RunOut, RunStatusOut, RunTriggerOut
from app.api.services.backtest_runner import run_backtest_job
from app.db.models import BacktestRun, EquityPoint, Strategy

router = APIRouter(tags=["runs"])


class EquityPointOut(BaseModel):
    date: str
    equity: float
    drawdown_pct: float


@router.post("/strategies/{strategy_id}/run", response_model=RunTriggerOut, status_code=202)
def trigger_run(strategy_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    strategy = db.get(Strategy, strategy_id)
    if strategy is None or strategy.is_archived:
        raise HTTPException(status_code=404, detail="Strategy not found")

    run = BacktestRun(
        strategy_id=strategy.id,
        config_snapshot=strategy.config,  # D032: frozen copy for reproducibility
        status="pending",
        progress_pct=0,
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    background_tasks.add_task(run_backtest_job, run.id)
    return {"run_id": run.id, "status": run.status}


@router.get("/runs/{run_id}/status", response_model=RunStatusOut)
def get_run_status(run_id: int, db: Session = Depends(get_db)):
    run = db.get(BacktestRun, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@router.get("/runs/{run_id}", response_model=RunOut)
def get_run(run_id: int, db: Session = Depends(get_db)):
    run = db.get(BacktestRun, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@router.get("/runs/{run_id}/equity-points", response_model=list[EquityPointOut])
def get_run_equity_points(run_id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(EquityPoint)
        .filter(EquityPoint.run_id == run_id)
        .order_by(EquityPoint.date)
        .all()
    )
    return [
        EquityPointOut(date=p.date.isoformat(), equity=float(p.equity), drawdown_pct=float(p.drawdown_pct))
        for p in rows
    ]


@router.get("/runs", response_model=list[RunOut])
def list_runs(
    strategy_id: int | None = None,
    sort_by: str = "created_at",
    limit: int = 50,
    db: Session = Depends(get_db),
):
    query = db.query(BacktestRun)
    if strategy_id is not None:
        query = query.filter(BacktestRun.strategy_id == strategy_id)

    sort_column = {"created_at": BacktestRun.created_at, "sharpe": BacktestRun.sharpe}.get(
        sort_by, BacktestRun.created_at
    )
    return query.order_by(sort_column.desc()).limit(limit).all()
