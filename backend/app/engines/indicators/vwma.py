import pandas as pd

from app.engines.indicators.registry import register


@register("vwma")
def compute(df: pd.DataFrame, period: int = 20, source: str = "close") -> dict[str, pd.Series]:
    price_vol = df[source] * df["volume"]
    vwma = price_vol.rolling(window=period).sum() / df["volume"].rolling(window=period).sum()
    return {f"vwma_{period}": vwma}
