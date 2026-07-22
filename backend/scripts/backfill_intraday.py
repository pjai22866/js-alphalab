import sys
from datetime import date, timedelta

from app.db.base import SessionLocal
from app.db.models import DataJob, Symbol
from app.engines.data.adapters.upstox_adapter import fetch_intraday_candles
from app.engines.data.candle_store import upsert_candles
from app.engines.data.rate_limiter import RateLimiter
from app.engines.data.upstox_auth import get_valid_access_token

YEARS_BACK = 3
JOB_TYPE = "upstox_intraday_backfill"
UNIT = "minutes"
INTERVAL_BY_TIMEFRAME = {"15m": "15", "30m": "30"}
# Upstox v3 historical-candle rejects (400 UDAPI1148 "Invalid date range")
# requests spanning too many days; the max window is narrower for finer
# granularities. 30m tolerates a full quarter; 15m only tolerates ~1 month.
CHUNK_MONTHS_BY_TIMEFRAME = {"15m": 1, "30m": 3}


def generate_date_chunks(start: date, end: date, months_per_chunk: int) -> list[tuple[date, date]]:
    year = start.year
    month = ((start.month - 1) // months_per_chunk) * months_per_chunk + 1
    cur_start = date(year, month, 1)
    chunks = []

    while cur_start <= end:
        chunk_end_month = month + months_per_chunk - 1
        chunk_end_year = year
        if chunk_end_month > 12:
            chunk_end_month -= 12
            chunk_end_year += 1

        if chunk_end_month == 12:
            next_month_first = date(chunk_end_year + 1, 1, 1)
        else:
            next_month_first = date(chunk_end_year, chunk_end_month + 1, 1)
        cur_end = next_month_first - timedelta(days=1)

        chunk_start = max(cur_start, start)
        chunk_end = min(cur_end, end)
        chunks.append((chunk_start, chunk_end))

        month += months_per_chunk
        if month > 12:
            month -= 12
            year += 1
        cur_start = date(year, month, 1)

    return chunks


def run_backfill(timeframe: str) -> None:
    interval = INTERVAL_BY_TIMEFRAME[timeframe]
    session = SessionLocal()

    access_token = get_valid_access_token(session)
    if not access_token:
        print("No valid Upstox access token. Run 'python -m scripts.upstox_login' first.", file=sys.stderr)
        session.close()
        sys.exit(1)

    end = date.today()
    start = end.replace(year=end.year - YEARS_BACK)
    quarters = generate_date_chunks(start, end, CHUNK_MONTHS_BY_TIMEFRAME[timeframe])

    job = (
        session.query(DataJob)
        .filter(
            DataJob.job_type == JOB_TYPE,
            DataJob.timeframe == timeframe,
            DataJob.status.in_(["running", "paused"]),
        )
        .order_by(DataJob.created_at.desc())
        .first()
    )
    if job is None:
        job = DataJob(
            job_type=JOB_TYPE,
            timeframe=timeframe,
            status="running",
            checkpoint={"completed": []},
            stats={"failed_chunks": []},
        )
        session.add(job)
        session.commit()
        print(f"Starting new {timeframe} backfill job (id={job.id}).")
    else:
        job.status = "running"
        session.commit()
        print(
            f"Resuming {timeframe} backfill job (id={job.id}), "
            f"{len(job.checkpoint.get('completed', []))} chunks already done."
        )

    completed = set(job.checkpoint.get("completed", []))
    failed_chunks = list((job.stats or {}).get("failed_chunks", []))

    symbols = (
        session.query(Symbol)
        .filter(Symbol.asset_class == "equity", Symbol.upstox_key.isnot(None))
        .order_by(Symbol.symbol)
        .all()
    )
    total_chunks = len(symbols) * len(quarters)

    limiter = RateLimiter()
    token_check_counter = 0

    for sym in symbols:
        for q_start, q_end in quarters:
            chunk_key = f"{sym.id}:{q_start.isoformat()}"
            if chunk_key in completed:
                continue

            token_check_counter += 1
            if token_check_counter % 20 == 0:
                access_token = get_valid_access_token(session)
                if not access_token:
                    job.status = "paused"
                    session.commit()
                    print(
                        "Upstox access token expired mid-run. Job paused at "
                        f"{len(completed)}/{total_chunks} chunks. Re-login and re-run to resume."
                    )
                    session.close()
                    return

            try:
                rows = fetch_intraday_candles(
                    sym.upstox_key, UNIT, interval, q_start, q_end, access_token, limiter
                )
            except Exception as exc:
                status_code = getattr(getattr(exc, "response", None), "status_code", None)
                if status_code == 401:
                    job.status = "paused"
                    session.commit()
                    print(
                        "Upstox rejected the access token (401). Job paused at "
                        f"{len(completed)}/{total_chunks} chunks. Re-login and re-run to resume."
                    )
                    session.close()
                    return
                failed_chunks.append(
                    {"symbol": sym.symbol, "quarter": q_start.isoformat(), "reason": str(exc)}
                )
                completed.add(chunk_key)
                job.checkpoint = {"completed": list(completed)}
                job.stats = {**(job.stats or {}), "failed_chunks": failed_chunks}
                session.commit()
                continue

            if rows is None:
                failed_chunks.append(
                    {
                        "symbol": sym.symbol,
                        "quarter": q_start.isoformat(),
                        "reason": "throttled after backoff (429)",
                    }
                )
            elif rows:
                upsert_candles(session, sym.id, timeframe, rows)

            completed.add(chunk_key)
            job.checkpoint = {"completed": list(completed)}
            job.stats = {**(job.stats or {}), "failed_chunks": failed_chunks}
            session.commit()

    job.status = "completed"
    job.stats = {
        **(job.stats or {}),
        "total_chunks": total_chunks,
        "completed_chunks": len(completed),
        "failed_chunk_count": len(failed_chunks),
    }
    session.commit()
    session.close()

    print(
        f"{timeframe} backfill complete: {len(completed)}/{total_chunks} chunks, "
        f"{len(failed_chunks)} failed chunks logged."
    )


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in INTERVAL_BY_TIMEFRAME:
        print("Usage: python -m scripts.backfill_intraday <15m|30m>", file=sys.stderr)
        sys.exit(1)
    run_backfill(sys.argv[1])
