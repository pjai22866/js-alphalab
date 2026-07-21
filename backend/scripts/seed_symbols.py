import csv
import io
import sys

import requests

from app.db.base import SessionLocal
from app.db.models import Symbol

NSE_NIFTY500_URL = "https://nsearchives.nseindia.com/content/indices/ind_nifty500list.csv"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept": "text/csv,*/*",
}
MIN_EXPECTED_ROWS = 400


def fetch_nifty500_rows() -> list[dict]:
    response = requests.get(NSE_NIFTY500_URL, headers=HEADERS, timeout=30)
    response.raise_for_status()
    reader = csv.DictReader(io.StringIO(response.text))
    return list(reader)


def yf_ticker_for(symbol: str) -> str:
    return f"{symbol}.NS"


def seed_symbols() -> None:
    rows = fetch_nifty500_rows()
    if len(rows) < MIN_EXPECTED_ROWS:
        print(
            f"Only got {len(rows)} rows from NSE, expected ~500. Aborting without writing.",
            file=sys.stderr,
        )
        sys.exit(1)

    session = SessionLocal()
    inserted = 0
    updated = 0
    try:
        for row in rows:
            symbol = row["Symbol"].strip()
            name = row["Company Name"].strip()
            existing = session.query(Symbol).filter_by(symbol=symbol).one_or_none()
            if existing is None:
                session.add(
                    Symbol(
                        symbol=symbol,
                        name=name,
                        yf_ticker=yf_ticker_for(symbol),
                        asset_class="equity",
                    )
                )
                inserted += 1
            else:
                existing.name = name
                if not existing.yf_ticker:
                    existing.yf_ticker = yf_ticker_for(symbol)
                updated += 1
        session.commit()
    finally:
        session.close()

    print(f"Symbols seeded: {inserted} inserted, {updated} updated, {len(rows)} total from NSE list.")


if __name__ == "__main__":
    seed_symbols()
