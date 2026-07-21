from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.db.models import Candle


def upsert_candles(session: Session, symbol_id: int, timeframe: str, rows: list[dict]) -> int:
    """Idempotent insert of normalized candle rows for one symbol/timeframe.

    Each row must have keys: ts, open, high, low, close, volume.
    Returns the number of rows actually inserted (conflicts are skipped).
    """
    if not rows:
        return 0

    values = [
        {
            "symbol_id": symbol_id,
            "timeframe": timeframe,
            "ts": row["ts"],
            "open": row["open"],
            "high": row["high"],
            "low": row["low"],
            "close": row["close"],
            "volume": row["volume"],
        }
        for row in rows
    ]

    stmt = pg_insert(Candle.__table__).values(values)
    stmt = stmt.on_conflict_do_nothing(index_elements=["symbol_id", "timeframe", "ts"])
    stmt = stmt.returning(Candle.symbol_id)
    result = session.execute(stmt)
    return len(result.fetchall())
