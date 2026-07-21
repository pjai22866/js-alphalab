import numpy as np
import pandas as pd


def wilder_rma(series: pd.Series, period: int) -> pd.Series:
    """Wilder's running moving average (Pine Script ta.rma equivalent).

    Seeded with the SMA of the first `period` values; smoothed thereafter
    with alpha = 1/period. Used by RSI, ATR, ADX, and Supertrend so all four
    smooth identically (D027).
    """
    values = series.to_numpy(dtype=float)
    n = len(values)
    result = np.full(n, np.nan)

    first_valid = 0
    while first_valid < n and np.isnan(values[first_valid]):
        first_valid += 1

    if n - first_valid < period:
        return pd.Series(result, index=series.index)

    seed_end = first_valid + period
    result[seed_end - 1] = np.mean(values[first_valid:seed_end])

    alpha = 1.0 / period
    for i in range(seed_end, n):
        result[i] = values[i] * alpha + result[i - 1] * (1 - alpha)

    return pd.Series(result, index=series.index)
