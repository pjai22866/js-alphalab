import numpy as np
import pandas as pd

from app.engines.indicators.registry import register


def ema_series(series: pd.Series, period: int) -> pd.Series:
    """Standard EMA, seeded with the SMA of the first `period` valid values
    (matches TradingView's ta.ema, including its internal use inside MACD).

    Skips any leading NaNs before seeding, so this can be applied directly to
    an already-NaN-warmup series (e.g. MACD's signal line over the macd
    series) without special-casing the caller.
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

    alpha = 2.0 / (period + 1)
    for i in range(seed_end, n):
        result[i] = values[i] * alpha + result[i - 1] * (1 - alpha)

    return pd.Series(result, index=series.index)


@register("ema")
def compute(df: pd.DataFrame, period: int = 20, source: str = "close") -> dict[str, pd.Series]:
    return {f"ema_{period}": ema_series(df[source], period)}
