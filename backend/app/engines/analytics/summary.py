from app.engines.analytics.drawdown import compute_drawdown
from app.engines.analytics.exposure import compute_exposure
from app.engines.analytics.monthly import compute_avg_monthly_return, compute_monthly_returns
from app.engines.analytics.pnl import compute_cagr_or_return, compute_net_pnl
from app.engines.analytics.pnl_distribution import compute_pnl_distribution
from app.engines.analytics.risk_adjusted import compute_calmar, compute_sharpe, compute_sortino
from app.engines.analytics.trade_stats import compute_trade_stats


def compute_all_metrics(
    equity_points: list[dict],
    trades: list,
    starting_capital: float,
    rf_annual: float = 0.0,
    direction: str | None = None,
) -> dict:
    net_pnl = compute_net_pnl(equity_points, starting_capital)
    return_metric = compute_cagr_or_return(equity_points, starting_capital)
    dd = compute_drawdown(equity_points)
    sharpe = compute_sharpe(equity_points, rf_annual)
    sortino = compute_sortino(equity_points, rf_annual)
    calmar = compute_calmar(return_metric["value"], dd["max_dd_pct"])
    trade_stats = compute_trade_stats(trades, direction=direction, starting_capital=starting_capital)
    exposure_pct = compute_exposure(equity_points, trades)
    monthly_returns = compute_monthly_returns(equity_points, starting_capital)
    avg_monthly = compute_avg_monthly_return(equity_points, starting_capital)
    pnl_distribution = compute_pnl_distribution(trades, starting_capital)

    return {
        "net_pnl": net_pnl["net_pnl"],
        "net_pnl_pct": net_pnl["net_pnl_pct"],
        "return_metric": return_metric["metric"],
        "return_metric_value": return_metric["value"],
        "return_metric_note": return_metric["note"],
        "sharpe": sharpe,
        "sortino": sortino,
        "calmar": calmar,
        "max_dd_pct": dd["max_dd_pct"],
        "dd_peak_date": dd["peak_date"],
        "dd_trough_date": dd["trough_date"],
        "dd_duration_days": dd["duration_days"],
        "dd_recovery_date": dd["recovery_date"],
        "dd_recovery_days": dd["recovery_days"],
        "underwater_curve": dd["underwater_curve"],
        "exposure_pct": exposure_pct,
        "monthly_returns": monthly_returns,
        "avg_monthly_return_pct": avg_monthly["avg_monthly_return_pct"],
        "avg_monthly_pnl": avg_monthly["avg_monthly_pnl"],
        "trade_pnl_distribution": pnl_distribution,
        **trade_stats,
    }
