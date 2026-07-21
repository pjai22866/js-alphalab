import pandas as pd


def equity_series(equity_points: list[dict]) -> pd.Series:
    df = pd.DataFrame(equity_points).sort_values("date")
    return pd.Series(df["equity"].to_numpy(dtype=float), index=pd.to_datetime(df["date"]))


def daily_returns(equity_points: list[dict]) -> pd.Series:
    """Day-over-day % change. First day has no prior day, so it's dropped."""
    return equity_series(equity_points).pct_change().dropna()
