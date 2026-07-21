import numpy as np

from app.engines.analytics.returns import daily_returns

TRADING_DAYS_PER_YEAR = 252


def compute_sharpe(equity_points: list[dict], rf_annual: float = 0.0) -> float | None:
    returns = daily_returns(equity_points)
    rf_daily = rf_annual / TRADING_DAYS_PER_YEAR
    excess = returns - rf_daily
    std = excess.std()
    if std == 0:
        return None
    return (excess.mean() / std) * np.sqrt(TRADING_DAYS_PER_YEAR)


def compute_sortino(equity_points: list[dict], rf_annual: float = 0.0) -> float | None:
    returns = daily_returns(equity_points)
    rf_daily = rf_annual / TRADING_DAYS_PER_YEAR
    excess = returns - rf_daily
    downside = excess.clip(upper=0)
    downside_deviation = np.sqrt((downside**2).mean())
    if downside_deviation == 0:
        return None
    return (excess.mean() / downside_deviation) * np.sqrt(TRADING_DAYS_PER_YEAR)


def compute_calmar(return_metric_value_pct: float, max_dd_pct: float) -> float:
    """return_metric_value_pct: CAGR% or plain-return% (whichever pnl.py produced).
    max_dd_pct is negative or zero; zero drawdown -> infinite Calmar (no risk taken),
    matching the same 'infinity' convention as profit factor, not the Sharpe/Sortino
    '--' (undefined) convention -- these represent different situations.
    """
    if max_dd_pct == 0:
        return float("inf")
    return return_metric_value_pct / abs(max_dd_pct)
