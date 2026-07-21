from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import pandas as pd
import yfinance as yf

IST = ZoneInfo("Asia/Kolkata")
BAR_OPEN_HOUR = 9
BAR_OPEN_MINUTE = 15


def fetch_daily_candles(yf_ticker: str, start: date, end: date) -> list[dict]:
    """Fetch daily OHLCV for yf_ticker over [start, end], normalized to the
    common candle contract (ts = bar-OPEN time, 09:15 IST for the trading day).

    Rejects rows with high < low or any negative OHLCV value. Returns a list
    of dicts with keys: ts, open, high, low, close, volume. Does not include
    symbol_id/timeframe -- the caller attaches those.
    """
    df = yf.download(
        yf_ticker,
        start=start.isoformat(),
        end=(end + timedelta(days=1)).isoformat(),
        interval="1d",
        auto_adjust=True,
        progress=False,
    )
    if df.empty:
        return []

    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)

    rows = []
    for idx, r in df.iterrows():
        bar_date = idx.date() if hasattr(idx, "date") else idx
        o, h, l, c, v = r["Open"], r["High"], r["Low"], r["Close"], r["Volume"]

        if pd.isna(o) or pd.isna(h) or pd.isna(l) or pd.isna(c) or pd.isna(v):
            continue
        if h < l or o < 0 or h < 0 or l < 0 or c < 0 or v < 0:
            continue

        ts = datetime(
            bar_date.year, bar_date.month, bar_date.day, BAR_OPEN_HOUR, BAR_OPEN_MINUTE, tzinfo=IST
        )
        rows.append(
            {
                "ts": ts,
                "open": float(o),
                "high": float(h),
                "low": float(l),
                "close": float(c),
                "volume": int(v),
            }
        )

    return rows
