from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.schemas import TradeOut
from app.db.models import Symbol
from app.db.models import Trade as TradeRow

router = APIRouter(tags=["trades"])


@router.get("/trades", response_model=list[TradeOut])
def list_trades(
    run_id: int | None = None,
    symbol: str | None = None,
    win: bool | None = None,
    exit_reason: str | None = None,
    limit: int = 200,
    db: Session = Depends(get_db),
):
    query = db.query(TradeRow, Symbol.symbol).join(Symbol, Symbol.id == TradeRow.symbol_id)

    if run_id is not None:
        query = query.filter(TradeRow.run_id == run_id)
    if symbol is not None:
        query = query.filter(Symbol.symbol == symbol)
    if exit_reason is not None:
        query = query.filter(TradeRow.exit_reason == exit_reason)
    if win is not None:
        query = query.filter(TradeRow.pnl > 0) if win else query.filter(TradeRow.pnl <= 0)

    rows = query.order_by(TradeRow.entry_ts.desc()).limit(limit).all()

    return [
        TradeOut(
            id=trade.id,
            run_id=trade.run_id,
            symbol=symbol_str,
            direction=trade.direction,
            entry_ts=trade.entry_ts,
            entry_price=trade.entry_price,
            exit_ts=trade.exit_ts,
            exit_price=trade.exit_price,
            pnl=trade.pnl,
            r_multiple=trade.r_multiple,
            exit_reason=trade.exit_reason,
            entry_snapshot=trade.entry_snapshot,
        )
        for trade, symbol_str in rows
    ]
