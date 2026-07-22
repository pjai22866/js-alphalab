from typing import Callable

EXIT_REASONS = ("sl", "tp", "exit_rule", "trailing_stop")


def _max_consecutive(values: list[float], predicate: Callable[[float], bool]) -> int:
    max_streak = 0
    current = 0
    for v in values:
        if predicate(v):
            current += 1
            max_streak = max(max_streak, current)
        else:
            current = 0
    return max_streak


def _avg_duration(trades: list, bars: bool) -> float | None:
    if not trades:
        return None
    if bars:
        values = [t.exit_bar_index - t.entry_bar_index for t in trades]
    else:
        values = [(t.exit_ts - t.entry_ts).total_seconds() / 86400 for t in trades]
    return sum(values) / len(values)


def _exit_reason_breakdown(trades: list) -> dict:
    total = len(trades)
    breakdown: dict[str, dict] = {}
    for reason in EXIT_REASONS:
        count = sum(1 for t in trades if t.exit_reason == reason)
        if count == 0:
            continue
        breakdown[reason] = {"count": count, "pct": count / total * 100}
    return breakdown


def _direction_side_stats(trades: list, starting_capital: float) -> dict:
    if not trades:
        return {"count": 0, "win_rate_pct": None, "avg_pnl_pct": None}
    wins = [t for t in trades if t.pnl > 0]
    pnl_pcts = [t.pnl / starting_capital * 100 for t in trades] if starting_capital else []
    return {
        "count": len(trades),
        "win_rate_pct": len(wins) / len(trades) * 100,
        "avg_pnl_pct": (sum(pnl_pcts) / len(pnl_pcts)) if pnl_pcts else None,
    }


def _direction_breakdown(trades: list, starting_capital: float) -> dict:
    return {
        "long": _direction_side_stats([t for t in trades if t.direction == "long"], starting_capital),
        "short": _direction_side_stats([t for t in trades if t.direction == "short"], starting_capital),
    }


def compute_trade_stats(trades: list, direction: str | None = None, starting_capital: float = 0.0) -> dict:
    if not trades:
        result = {
            "profit_factor": None,
            "expectancy": None,
            "win_rate_pct": None,
            "avg_win": None,
            "avg_loss": None,
            "largest_win": None,
            "largest_loss": None,
            "max_consecutive_wins": 0,
            "max_consecutive_losses": 0,
            "avg_win_duration_bars": None,
            "avg_win_duration_days": None,
            "avg_loss_duration_bars": None,
            "avg_loss_duration_days": None,
            "total_fees": 0.0,
            "exit_reason_breakdown": {},
        }
        if direction == "both":
            result["direction_breakdown"] = _direction_breakdown(trades, starting_capital)
        return result

    pnls = [t.pnl for t in trades]
    wins = [p for p in pnls if p > 0]
    losses = [p for p in pnls if p < 0]
    winning_trades = [t for t in trades if t.pnl > 0]
    losing_trades = [t for t in trades if t.pnl < 0]

    gross_profit = sum(wins)
    gross_loss = abs(sum(losses))
    if gross_loss == 0:
        profit_factor = float("inf") if gross_profit > 0 else None
    else:
        profit_factor = gross_profit / gross_loss

    result = {
        "profit_factor": profit_factor,
        "expectancy": sum(t.r_multiple for t in trades) / len(trades),
        "win_rate_pct": len(wins) / len(trades) * 100,
        "avg_win": (sum(wins) / len(wins)) if wins else None,
        "avg_loss": (sum(losses) / len(losses)) if losses else None,
        "largest_win": max(wins) if wins else None,
        "largest_loss": min(losses) if losses else None,
        "max_consecutive_wins": _max_consecutive(pnls, lambda p: p > 0),
        "max_consecutive_losses": _max_consecutive(pnls, lambda p: p < 0),
        "avg_win_duration_bars": _avg_duration(winning_trades, bars=True),
        "avg_win_duration_days": _avg_duration(winning_trades, bars=False),
        "avg_loss_duration_bars": _avg_duration(losing_trades, bars=True),
        "avg_loss_duration_days": _avg_duration(losing_trades, bars=False),
        "total_fees": sum(t.commission + t.slippage_cost for t in trades),
        "exit_reason_breakdown": _exit_reason_breakdown(trades),
    }
    if direction == "both":
        result["direction_breakdown"] = _direction_breakdown(trades, starting_capital)
    return result
