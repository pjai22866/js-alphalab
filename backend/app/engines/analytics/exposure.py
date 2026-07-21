def compute_exposure(equity_points: list[dict], trades: list) -> float:
    """D041: % of days with at least one open position, reconstructed from
    each trade's [entry_date, exit_date] interval (equity_points alone don't
    carry position-count information)."""
    if not equity_points:
        return 0.0

    intervals = [(t.entry_ts.date(), t.exit_ts.date()) for t in trades]
    dates = [ep["date"] for ep in equity_points]

    exposed_days = sum(1 for d in dates if any(start <= d <= end for start, end in intervals))
    return exposed_days / len(dates) * 100
