import time
from datetime import date, timedelta

from sqlalchemy import func

from app.db.base import SessionLocal
from app.db.models import Candle, DataJob, Symbol
from app.engines.data.adapters.yfinance_adapter import fetch_daily_candles
from app.engines.data.candle_store import upsert_candles

TIMEFRAME = "day"
YEARS_BACK = 3
POLITE_DELAY_SECONDS = 0.3
HOLIDAY_COVERAGE_THRESHOLD = 0.0  # 0 symbols present -> likely holiday
GAP_COVERAGE_THRESHOLD = 0.9  # < 90% of symbols present -> flag as real gap


def run_backfill() -> None:
    session = SessionLocal()
    job = DataJob(job_type="yfinance_daily_backfill", timeframe=TIMEFRAME, status="running", stats={})
    session.add(job)
    session.commit()

    end = date.today()
    start = end.replace(year=end.year - YEARS_BACK)

    symbols = (
        session.query(Symbol)
        .filter(Symbol.asset_class == "equity")
        .order_by(Symbol.symbol)
        .all()
    )

    processed = 0
    failed = []
    total_rows_inserted = 0

    for sym in symbols:
        if not sym.yf_ticker:
            failed.append({"symbol": sym.symbol, "reason": "no yf_ticker"})
            continue

        try:
            rows = fetch_daily_candles(sym.yf_ticker, start, end)
        except Exception as exc:
            failed.append({"symbol": sym.symbol, "reason": str(exc)})
            continue

        if not rows:
            failed.append({"symbol": sym.symbol, "reason": "no data returned"})
            continue

        inserted = upsert_candles(session, sym.id, TIMEFRAME, rows)
        session.commit()
        total_rows_inserted += inserted
        processed += 1

        job.checkpoint = {"processed": processed, "total": len(symbols)}
        session.commit()

        time.sleep(POLITE_DELAY_SECONDS)

    gap_report = compute_coverage_gaps(session, start, end, total_symbols=len(symbols))

    job.status = "completed"
    job.checkpoint = {"processed": processed, "total": len(symbols)}
    job.stats = {
        "symbols_total": len(symbols),
        "symbols_processed": processed,
        "symbols_failed": len(failed),
        "failed_detail": failed,
        "rows_inserted": total_rows_inserted,
        "likely_holidays": gap_report["likely_holidays"],
        "real_gaps": gap_report["real_gaps"],
    }
    session.commit()
    session.close()

    print(
        f"Backfill complete: {processed}/{len(symbols)} symbols, {total_rows_inserted} rows inserted, "
        f"{len(failed)} failed, {len(gap_report['likely_holidays'])} likely holidays, "
        f"{len(gap_report['real_gaps'])} real gaps flagged."
    )


def compute_coverage_gaps(session, start: date, end: date, total_symbols: int) -> dict:
    """Cross-symbol coverage heuristic: a weekday missing for nearly every
    symbol is almost certainly an NSE holiday; a weekday missing for only a
    minority of symbols is a real per-symbol data gap worth investigating.
    """
    rows = (
        session.query(func.date(Candle.ts).label("d"), func.count(func.distinct(Candle.symbol_id)))
        .filter(Candle.timeframe == TIMEFRAME, Candle.ts >= start, Candle.ts <= end)
        .group_by(func.date(Candle.ts))
        .all()
    )
    coverage = {d: cnt for d, cnt in rows}

    likely_holidays = []
    real_gaps = []

    cur = start
    while cur <= end:
        if cur.weekday() < 5:  # Monday-Friday
            cnt = coverage.get(cur, 0)
            if cnt <= total_symbols * HOLIDAY_COVERAGE_THRESHOLD:
                likely_holidays.append(cur.isoformat())
            elif cnt < total_symbols * GAP_COVERAGE_THRESHOLD:
                real_gaps.append(
                    {"date": cur.isoformat(), "symbols_present": cnt, "symbols_total": total_symbols}
                )
        cur += timedelta(days=1)

    return {"likely_holidays": likely_holidays, "real_gaps": real_gaps}


if __name__ == "__main__":
    run_backfill()
