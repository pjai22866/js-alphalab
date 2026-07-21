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
