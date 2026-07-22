from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.db.models import Candle, Symbol

router = APIRouter(tags=["candles"])


class CandleOut(BaseModel):
    ts: str
    open: float
    high: float
    low: float
    close: float
    volume: int


@router.get("/candles", response_model=list[CandleOut])
def list_candles(
    symbol: str,
    timeframe: str,
    date_from: date,
    date_to: date,
    db: Session = Depends(get_db),
):
    sym = db.query(Symbol).filter(Symbol.symbol == symbol).first()
    if sym is None:
        raise HTTPException(status_code=404, detail="Symbol not found")

    rows = (
        db.query(Candle)
        .filter(
            Candle.symbol_id == sym.id,
            Candle.timeframe == timeframe,
            Candle.ts >= date_from,
            Candle.ts <= date_to,
        )
        .order_by(Candle.ts)
        .all()
    )
    return [
        CandleOut(
            ts=c.ts.isoformat(), open=float(c.open), high=float(c.high),
            low=float(c.low), close=float(c.close), volume=c.volume,
        )
        for c in rows
    ]
