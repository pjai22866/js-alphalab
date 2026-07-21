import numpy as np
import pandas as pd

from app.engines.indicators.atr import true_range
from app.engines.indicators.registry import register
from app.engines.indicators.wilder import wilder_rma


@register("adx")
def compute(df: pd.DataFrame, period: int = 14) -> dict[str, pd.Series]:
    up_move = df["high"].diff()
    down_move = -df["low"].diff()

    plus_dm = np.where((up_move > down_move) & (up_move > 0), up_move, 0.0)
    minus_dm = np.where((down_move > up_move) & (down_move > 0), down_move, 0.0)
    plus_dm = pd.Series(plus_dm, index=df.index)
    minus_dm = pd.Series(minus_dm, index=df.index)

    tr = true_range(df)
    smoothed_tr = wilder_rma(tr, period)
    smoothed_plus_dm = wilder_rma(plus_dm, period)
    smoothed_minus_dm = wilder_rma(minus_dm, period)

    di_plus = 100 * (smoothed_plus_dm / smoothed_tr)
    di_minus = 100 * (smoothed_minus_dm / smoothed_tr)

    dx = 100 * (di_plus - di_minus).abs() / (di_plus + di_minus)
    adx = wilder_rma(dx, period)

    return {f"adx_{period}": adx, "di_plus": di_plus, "di_minus": di_minus}
