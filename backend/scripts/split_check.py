import sys
from datetime import date

from sqlalchemy import text

from app.db.base import SessionLocal
from app.db.models import Candle, Symbol
from app.engines.data.adapters.upstox_adapter import fetch_intraday_candles
from app.engines.data.candle_store import upsert_candles
from app.engines.data.rate_limiter import RateLimiter
from app.engines.data.upstox_auth import get_valid_access_token
from scripts.backfill_intraday import (
    CHUNK_MONTHS_BY_TIMEFRAME,
    INTERVAL_BY_TIMEFRAME,
    UNIT,
    YEARS_BACK,
    generate_date_chunks,
)

MISMATCH_THRESHOLD_PCT = 2.0

CHECK_QUERY = text("""
    WITH daily AS (
        SELECT symbol_id, (ts AT TIME ZONE 'Asia/Kolkata')::date AS trade_date, close AS daily_close
        FROM candles WHERE timeframe = 'day'
    ),
    intraday_last AS (
        SELECT DISTINCT ON (symbol_id, (ts AT TIME ZONE 'Asia/Kolkata')::date)
            symbol_id, (ts AT TIME ZONE 'Asia/Kolkata')::date AS trade_date, close AS intraday_close
        FROM candles WHERE timeframe = '30m'
        ORDER BY symbol_id, (ts AT TIME ZONE 'Asia/Kolkata')::date, ts DESC
    ),
    joined AS (
        SELECT d.symbol_id, d.trade_date, d.daily_close, i.intraday_close
        FROM daily d
        JOIN intraday_last i ON i.symbol_id = d.symbol_id AND i.trade_date = d.trade_date
    ),
    latest_per_symbol AS (
        -- Only the most recent overlapping date per symbol: yfinance's auto_adjust=True
        -- (D010) retroactively rescales older daily closes for dividends/splits, so
        -- comparing full history against raw Upstox intraday prices produces false
        -- positives on nearly every dividend-paying stock. Only the latest bar is
        -- expected to match raw price closely -- a real split/bonus is what breaks that.
        SELECT DISTINCT ON (symbol_id) symbol_id, trade_date, daily_close, intraday_close
        FROM joined
        ORDER BY symbol_id, trade_date DESC
    )
    SELECT symbol_id, trade_date, daily_close, intraday_close,
           ABS(daily_close - intraday_close) / daily_close * 100 AS pct_diff
    FROM latest_per_symbol
    WHERE ABS(daily_close - intraday_close) / daily_close * 100 > :threshold
    ORDER BY symbol_id
""")


def find_mismatches(session, threshold: float = MISMATCH_THRESHOLD_PCT) -> list[dict]:
    rows = session.execute(CHECK_QUERY, {"threshold": threshold}).mappings().all()
    return [dict(r) for r in rows]


def redownload_symbol(session, symbol: Symbol, access_token: str, limiter: RateLimiter) -> None:
    session.query(Candle).filter(
        Candle.symbol_id == symbol.id, Candle.timeframe.in_(["15m", "30m", "1h"])
    ).delete(synchronize_session=False)
    session.commit()

    end = date.today()
    start = end.replace(year=end.year - YEARS_BACK)

    for timeframe, interval in INTERVAL_BY_TIMEFRAME.items():
        chunks = generate_date_chunks(start, end, CHUNK_MONTHS_BY_TIMEFRAME[timeframe])
        for q_start, q_end in chunks:
            rows = fetch_intraday_candles(
                symbol.upstox_key, UNIT, interval, q_start, q_end, access_token, limiter
            )
            if rows:
                upsert_candles(session, symbol.id, timeframe, rows)
                session.commit()


def run_split_check() -> None:
    session = SessionLocal()

    access_token = get_valid_access_token(session)
    if not access_token:
        print("No valid Upstox access token. Run 'python -m scripts.upstox_login' first.", file=sys.stderr)
        session.close()
        sys.exit(1)

    mismatches = find_mismatches(session)
    if not mismatches:
        print("No corporate-action mismatches found (all daily vs intraday closes within 2%).")
        session.close()
        return

    flagged_symbol_ids = sorted({m["symbol_id"] for m in mismatches})
    print(
        f"Found {len(mismatches)} mismatched (symbol, date) pairs across "
        f"{len(flagged_symbol_ids)} symbols:"
    )
    for m in mismatches:
        sym = session.get(Symbol, m["symbol_id"])
        print(
            f"  {sym.symbol}: {m['trade_date']} daily={m['daily_close']} "
            f"intraday={m['intraday_close']} diff={m['pct_diff']:.2f}%"
        )

    limiter = RateLimiter()
    for symbol_id in flagged_symbol_ids:
        symbol = session.get(Symbol, symbol_id)
        if not symbol.upstox_key:
            print(f"Skipping {symbol.symbol}: no upstox_key.")
            continue
        print(f"Re-downloading full intraday history for {symbol.symbol}...")
        redownload_symbol(session, symbol, access_token, limiter)
        print(f"Done: {symbol.symbol}")

    session.close()
    print("Split-check complete. Re-run 'python -m scripts.resample_1h' to refresh 1H bars for affected symbols.")


if __name__ == "__main__":
    run_split_check()
