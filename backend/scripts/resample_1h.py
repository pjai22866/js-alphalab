from sqlalchemy import text

from app.db.base import SessionLocal

RESAMPLE_QUERY = text("""
    WITH ranked AS (
        SELECT
            symbol_id,
            (ts AT TIME ZONE 'Asia/Kolkata')::date AS trade_date,
            ts, open, high, low, close, volume,
            ROW_NUMBER() OVER (
                PARTITION BY symbol_id, (ts AT TIME ZONE 'Asia/Kolkata')::date
                ORDER BY ts
            ) AS rn
        FROM candles
        WHERE timeframe = '30m'
    ),
    grouped AS (
        SELECT
            symbol_id,
            trade_date,
            (rn - 1) / 2 AS group_idx,
            ts, open, high, low, close, volume
        FROM ranked
    )
    INSERT INTO candles (symbol_id, timeframe, ts, open, high, low, close, volume)
    SELECT
        symbol_id,
        '1h' AS timeframe,
        MIN(ts) AS ts,
        (array_agg(open ORDER BY ts ASC))[1] AS open,
        MAX(high) AS high,
        MIN(low) AS low,
        (array_agg(close ORDER BY ts DESC))[1] AS close,
        SUM(volume) AS volume
    FROM grouped
    GROUP BY symbol_id, trade_date, group_idx
    ON CONFLICT (symbol_id, timeframe, ts) DO NOTHING
""")


def run_resample() -> None:
    session = SessionLocal()
    result = session.execute(RESAMPLE_QUERY)
    session.commit()
    session.close()
    print(f"1H resample complete: {result.rowcount} new bars inserted (existing bars left untouched).")


if __name__ == "__main__":
    run_resample()
