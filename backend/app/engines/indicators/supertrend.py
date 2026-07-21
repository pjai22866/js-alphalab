import numpy as np
import pandas as pd

from app.engines.indicators.atr import true_range
from app.engines.indicators.registry import register
from app.engines.indicators.wilder import wilder_rma


@register("supertrend")
def compute(df: pd.DataFrame, period: int = 10, mult: float = 3.0) -> dict[str, pd.Series]:
    high = df["high"].to_numpy(dtype=float)
    low = df["low"].to_numpy(dtype=float)
    close = df["close"].to_numpy(dtype=float)
    n = len(close)

    atr = wilder_rma(true_range(df), period).to_numpy(dtype=float)
    hl2 = (high + low) / 2.0
    basic_upper = hl2 + mult * atr
    basic_lower = hl2 - mult * atr

    final_upper = np.full(n, np.nan)
    final_lower = np.full(n, np.nan)
    trend = np.full(n, np.nan)
    st_line = np.full(n, np.nan)

    first_valid = 0
    while first_valid < n and np.isnan(atr[first_valid]):
        first_valid += 1

    if first_valid < n:
        final_upper[first_valid] = basic_upper[first_valid]
        final_lower[first_valid] = basic_lower[first_valid]
        trend[first_valid] = 1.0
        st_line[first_valid] = final_lower[first_valid]

        for i in range(first_valid + 1, n):
            if basic_upper[i] < final_upper[i - 1] or close[i - 1] > final_upper[i - 1]:
                final_upper[i] = basic_upper[i]
            else:
                final_upper[i] = final_upper[i - 1]

            if basic_lower[i] > final_lower[i - 1] or close[i - 1] < final_lower[i - 1]:
                final_lower[i] = basic_lower[i]
            else:
                final_lower[i] = final_lower[i - 1]

            if close[i] > final_upper[i - 1]:
                trend[i] = 1.0
            elif close[i] < final_lower[i - 1]:
                trend[i] = -1.0
            else:
                trend[i] = trend[i - 1]

            st_line[i] = final_lower[i] if trend[i] == 1.0 else final_upper[i]

    return {
        "st_line": pd.Series(st_line, index=df.index),
        "st_dir": pd.Series(trend, index=df.index),
    }
