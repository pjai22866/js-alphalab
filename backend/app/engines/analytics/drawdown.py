from app.engines.analytics.returns import equity_series


def compute_drawdown(equity_points: list[dict]) -> dict:
    eq = equity_series(equity_points)
    running_peak = eq.cummax()
    dd_pct = (eq - running_peak) / running_peak * 100

    max_dd_pct = dd_pct.min()
    trough_date = dd_pct.idxmin()
    peak_value = running_peak.loc[trough_date]

    # last occurrence of the peak value at/before the trough (the high right before the decline)
    up_to_trough = eq.loc[:trough_date]
    peak_date = up_to_trough[up_to_trough == peak_value].index[-1]
    duration_days = (trough_date - peak_date).days

    post_trough = eq.loc[trough_date:]
    recovered = post_trough[post_trough >= peak_value]
    if len(recovered) > 0:
        recovery_date = recovered.index[0]
        recovery_days = (recovery_date - trough_date).days
    else:
        recovery_date = None
        recovery_days = None

    underwater_curve = [{"date": idx.date(), "drawdown_pct": val} for idx, val in dd_pct.items()]

    return {
        "max_dd_pct": max_dd_pct,
        "peak_date": peak_date.date(),
        "trough_date": trough_date.date(),
        "duration_days": duration_days,
        "recovery_date": recovery_date.date() if recovery_date is not None else None,
        "recovery_days": recovery_days,
        "underwater_curve": underwater_curve,
    }
