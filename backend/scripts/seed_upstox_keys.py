import gzip
import json
import sys
from io import BytesIO

import requests

from app.db.base import SessionLocal
from app.db.models import Symbol

INSTRUMENTS_URL = "https://assets.upstox.com/market-quote/instruments/exchange/complete.json.gz"
MIN_EXPECTED_INSTRUMENTS = 50000


def fetch_instrument_master() -> list[dict]:
    response = requests.get(INSTRUMENTS_URL, timeout=60)
    response.raise_for_status()
    with gzip.GzipFile(fileobj=BytesIO(response.content)) as f:
        return json.load(f)


def seed_upstox_keys() -> None:
    instruments = fetch_instrument_master()
    if len(instruments) < MIN_EXPECTED_INSTRUMENTS:
        print(
            f"Only got {len(instruments)} instruments, expected tens of thousands. Aborting.",
            file=sys.stderr,
        )
        sys.exit(1)

    nse_eq = {
        inst["trading_symbol"].strip().upper(): inst["instrument_key"]
        for inst in instruments
        if inst.get("segment") == "NSE_EQ"
    }

    session = SessionLocal()
    matched = 0
    unmatched = []
    try:
        symbols = session.query(Symbol).filter(Symbol.asset_class == "equity").all()
        for sym in symbols:
            key = nse_eq.get(sym.symbol.strip().upper())
            if key:
                sym.upstox_key = key
                matched += 1
            else:
                unmatched.append(sym.symbol)
        session.commit()
    finally:
        session.close()

    print(f"Upstox keys matched: {matched}/{matched + len(unmatched)}")
    if unmatched:
        print(f"Unmatched symbols ({len(unmatched)}): {', '.join(unmatched)}")


if __name__ == "__main__":
    seed_upstox_keys()
