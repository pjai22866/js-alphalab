from app.engines.analytics.returns import equity_series


def compute_net_pnl(equity_points: list[dict], starting_capital: float) -> dict:
    final_equity = equity_series(equity_points).iloc[-1]
    net_pnl = final_equity - starting_capital
    return {
        "net_pnl": net_pnl,
        "net_pnl_pct": (net_pnl / starting_capital) * 100 if starting_capital else 0.0,
    }


def compute_cagr_or_return(equity_points: list[dict], starting_capital: float) -> dict:
    eq = equity_series(equity_points)
    final_equity = eq.iloc[-1]
    calendar_days = (eq.index[-1] - eq.index[0]).days
    years = calendar_days / 365.25

    plain_return_pct = ((final_equity / starting_capital) - 1) * 100 if starting_capital else 0.0

    if years < 1:
        return {
            "metric": "return_pct",
            "value": plain_return_pct,
            "note": "Run is under 1 year -- showing plain return instead of CAGR.",
        }

    cagr_pct = ((final_equity / starting_capital) ** (1 / years) - 1) * 100 if starting_capital else 0.0
    return {"metric": "cagr", "value": cagr_pct, "note": None}
