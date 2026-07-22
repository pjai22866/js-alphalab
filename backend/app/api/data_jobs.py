from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.schemas import DataJobOut
from app.db.models import Candle, DataJob

router = APIRouter(tags=["data-jobs"])

SOURCE_BY_TIMEFRAME = {"day": "yfinance", "30m": "Upstox", "15m": "Upstox", "1h": "Upstox"}
TOTAL_UNIVERSE_SYMBOLS = 500


class CoverageOut(BaseModel):
    timeframe: str
    source: str
    symbols: int
    earliest: str | None
    latest: str | None
    status: str


@router.get("/data-coverage", response_model=list[CoverageOut])
def get_data_coverage(db: Session = Depends(get_db)):
    rows = (
        db.query(
            Candle.timeframe,
            func.count(func.distinct(Candle.symbol_id)),
            func.min(Candle.ts),
            func.max(Candle.ts),
        )
        .group_by(Candle.timeframe)
        .all()
    )
    coverage_by_tf = {tf: (n, earliest, latest) for tf, n, earliest, latest in rows}

    result = []
    for tf in ("day", "30m", "15m", "1h"):
        n, earliest, latest = coverage_by_tf.get(tf, (0, None, None))
        status = "ok" if n >= TOTAL_UNIVERSE_SYMBOLS else ("partial" if n > 0 else "none")
        result.append(
            CoverageOut(
                timeframe=tf,
                source=SOURCE_BY_TIMEFRAME[tf],
                symbols=n,
                earliest=earliest.date().isoformat() if earliest else None,
                latest=latest.date().isoformat() if latest else None,
                status=status,
            )
        )
    return result


@router.get("/data-jobs", response_model=list[DataJobOut])
def list_data_jobs(db: Session = Depends(get_db)):
    return db.query(DataJob).order_by(DataJob.created_at.desc()).all()


@router.get("/data-jobs/{job_id}", response_model=DataJobOut)
def get_data_job(job_id: int, db: Session = Depends(get_db)):
    job = db.get(DataJob, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Data job not found")
    return job
