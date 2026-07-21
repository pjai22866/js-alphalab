import numpy as np
import pandas as pd

from app.engines.indicators.registry import register
from app.engines.indicators.wilder import wilder_rma


@register("rsi")
def compute(df: pd.DataFrame, period: int = 14, source: str = "close") -> dict[str, pd.Series]:
    delta = df[source].diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)

    avg_gain = wilder_rma(gain, period)
    avg_loss = wilder_rma(loss, period)

    rs = avg_gain / avg_loss
    rsi = 100 - (100 / (1 + rs))
    rsi = rsi.where(avg_loss != 0, 100.0)
    rsi = rsi.where(~(avg_gain.isna() | avg_loss.isna()), np.nan)

    return {f"rsi_{period}": rsi}
