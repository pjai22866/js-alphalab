import pandas as pd


def fixed_stop(entry: float, pct: float, direction: str) -> float:
    if direction == "long":
        return entry * (1 - pct / 100)
    return entry * (1 + pct / 100)


def atr_stop(entry: float, atr_value: float, mult: float, direction: str) -> float:
    """ATR-based stop. Caller must pass the ATR value frozen at the entry bar --
    this function itself is stateless and doesn't recompute anything."""
    if direction == "long":
        return entry - mult * atr_value
    return entry + mult * atr_value


def swing_stop_series(
    df: pd.DataFrame, n: int = 10, buffer_pct: float = 0.5, direction: str = "long"
) -> pd.Series:
    if direction == "long":
        swing = df["low"].rolling(window=n).min()
        return swing * (1 - buffer_pct / 100)
    swing = df["high"].rolling(window=n).max()
    return swing * (1 + buffer_pct / 100)
