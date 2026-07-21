import pandas as pd

from app.engines.indicators.registry import register


@register("bollinger")
def compute(
    df: pd.DataFrame, period: int = 20, mult: float = 2.0, source: str = "close"
) -> dict[str, pd.Series]:
    mid = df[source].rolling(window=period).mean()
    std = df[source].rolling(window=period).std(ddof=0)

    return {
        "bb_upper": mid + mult * std,
        "bb_mid": mid,
        "bb_lower": mid - mult * std,
    }
