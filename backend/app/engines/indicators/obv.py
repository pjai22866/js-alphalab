import numpy as np
import pandas as pd

from app.engines.indicators.registry import register


@register("obv")
def compute(df: pd.DataFrame) -> dict[str, pd.Series]:
    direction = np.sign(df["close"].diff()).fillna(0)
    obv = (direction * df["volume"]).cumsum()
    return {"obv": obv}
