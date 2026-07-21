import pandas as pd


def compute_avg_turnover(df: pd.DataFrame, window: int = 20) -> pd.Series:
    """20-day average turnover (close * volume), for D036 deterministic
    slot-priority ranking when signals compete for scarce open-position slots.
    """
    turnover = df["close"] * df["volume"]
    return turnover.rolling(window=window).mean()
