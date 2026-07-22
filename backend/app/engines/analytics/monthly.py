from app.engines.analytics.returns import equity_series


def compute_monthly_returns(equity_points: list[dict], starting_capital: float) -> dict:
    """Calendar-month equity change %, shaped {year: {month: pct}} for a
    year x month heatmap. Each month's return is relative to the previous
    month's last recorded equity (or starting_capital for the very first
    month)."""
    eq = equity_series(equity_points)
    month_end_values = eq.groupby([eq.index.year, eq.index.month]).last()

    result: dict[int, dict[int, float]] = {}
    prev_value = starting_capital
    for (year, month), value in month_end_values.items():
        pct = ((value / prev_value) - 1) * 100 if prev_value else 0.0
        result.setdefault(year, {})[month] = pct
        prev_value = value

    return result


def compute_avg_monthly_return(equity_points: list[dict], starting_capital: float) -> dict:
    """Single aggregate monthly return/PnL, complementing the year x month
    heatmap above -- same month-end chaining logic, just averaged into one
    number instead of kept per (year, month)."""
    eq = equity_series(equity_points)
    month_end_values = eq.groupby([eq.index.year, eq.index.month]).last()

    if len(month_end_values) == 0:
        return {"avg_monthly_return_pct": None, "avg_monthly_pnl": None}

    pcts: list[float] = []
    pnls: list[float] = []
    prev_value = starting_capital
    for value in month_end_values:
        pcts.append(((value / prev_value) - 1) * 100 if prev_value else 0.0)
        pnls.append(value - prev_value)
        prev_value = value

    return {
        "avg_monthly_return_pct": sum(pcts) / len(pcts),
        "avg_monthly_pnl": sum(pnls) / len(pnls),
    }
