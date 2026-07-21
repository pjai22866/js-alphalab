from datetime import date, datetime
from urllib.parse import quote

from app.engines.data.rate_limiter import RateLimiter, get_with_backoff

BASE_URL = "https://api.upstox.com/v3/historical-candle"


def fetch_intraday_candles(
    upstox_key: str,
    unit: str,
    interval: str,
    start: date,
    end: date,
    access_token: str,
    limiter: RateLimiter,
) -> list[dict] | None:
    """Fetch intraday OHLCV for upstox_key over [start, end] via Upstox v3
    historical-candle API, normalized to the common candle contract.

    unit: "minutes"; interval: "15" or "30".
    Rejects rows with high < low or negative OHLCV.
    Returns None if still throttled (HTTP 429) after the backoff schedule --
    caller should treat this as skip-and-log, not a hard failure.
    """
    encoded_key = quote(upstox_key, safe="")
    url = f"{BASE_URL}/{encoded_key}/{unit}/{interval}/{end.isoformat()}/{start.isoformat()}"
    headers = {"Authorization": f"Bearer {access_token}", "Accept": "application/json"}

    response = get_with_backoff(limiter, url, headers)
    if response is None:
        return None

    response.raise_for_status()
    payload = response.json()

    candles = payload.get("data", {}).get("candles", [])
    rows = []
    for c in candles:
        ts_str, o, h, l, cl, v = c[0], c[1], c[2], c[3], c[4], c[5]
        if h < l or o < 0 or h < 0 or l < 0 or cl < 0 or v < 0:
            continue
        ts = datetime.fromisoformat(ts_str)
        rows.append(
            {
                "ts": ts,
                "open": float(o),
                "high": float(h),
                "low": float(l),
                "close": float(cl),
                "volume": int(v),
            }
        )

    rows.sort(key=lambda r: r["ts"])
    return rows
