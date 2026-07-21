import pandas as pd
from sqlalchemy import text
from sqlalchemy.orm import Session


def load_candle_data(db: Session, timeframe: str, date_from: str, date_to: str) -> dict[str, pd.DataFrame]:
    """DB -> dict[symbol, DataFrame] for the backtest engine. V1 universe is
    always Nifty 500 equity (asset_class='equity') -- no other universe value
    is supported yet."""
    query = text(
        """
        SELECT s.symbol, c.ts, c.open, c.high, c.low, c.close, c.volume
        FROM candles c
        JOIN symbols s ON s.id = c.symbol_id
        WHERE c.timeframe = :timeframe
          AND c.ts >= :date_from AND c.ts <= :date_to
          AND s.asset_class = 'equity'
        ORDER BY s.symbol, c.ts
        """
    )
    df = pd.read_sql(
        query, db.bind, params={"timeframe": timeframe, "date_from": date_from, "date_to": date_to}
    )
    if df.empty:
        return {}

    result = {}
    for symbol, group in df.groupby("symbol"):
        result[symbol] = group.drop(columns=["symbol"]).reset_index(drop=True)
    return result
