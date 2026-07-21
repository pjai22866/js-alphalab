import pandas as pd

from app.engines.indicators.registry import register


@register("sma")
def compute(df: pd.DataFrame, period: int = 20, source: str = "close") -> dict[str, pd.Series]:
    return {f"sma_{period}": df[source].rolling(window=period).mean()}
