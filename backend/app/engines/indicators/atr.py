import pandas as pd

from app.engines.indicators.registry import register
from app.engines.indicators.wilder import wilder_rma


def true_range(df: pd.DataFrame) -> pd.Series:
    prev_close = df["close"].shift(1)
    tr = pd.concat(
        [
            df["high"] - df["low"],
            (df["high"] - prev_close).abs(),
            (df["low"] - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    return tr


@register("atr")
def compute(df: pd.DataFrame, period: int = 14) -> dict[str, pd.Series]:
    tr = true_range(df)
    return {f"atr_{period}": wilder_rma(tr, period)}
