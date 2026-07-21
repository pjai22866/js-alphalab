import pandas as pd

from app.engines.indicators.ema import ema_series
from app.engines.indicators.registry import register


@register("macd")
def compute(
    df: pd.DataFrame,
    fast: int = 12,
    slow: int = 26,
    signal: int = 9,
    source: str = "close",
) -> dict[str, pd.Series]:
    fast_ema = ema_series(df[source], fast)
    slow_ema = ema_series(df[source], slow)
    macd_line = fast_ema - slow_ema
    signal_line = ema_series(macd_line, signal)
    histogram = macd_line - signal_line

    return {
        "macd": macd_line,
        "macd_signal": signal_line,
        "macd_hist": histogram,
    }
