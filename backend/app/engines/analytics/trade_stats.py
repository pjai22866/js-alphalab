from typing import Callable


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


def compute_trade_stats(trades: list) -> dict:
    if not trades:
        return {
            "profit_factor": None,
            "expectancy": None,
            "win_rate_pct": None,
            "avg_win": None,
            "avg_loss": None,
            "largest_win": None,
            "largest_loss": None,
            "max_consecutive_wins": 0,
            "max_consecutive_losses": 0,
            "avg_hold_bars": None,
            "avg_hold_days": None,
        }

    pnls = [t.pnl for t in trades]
    wins = [p for p in pnls if p > 0]
    losses = [p for p in pnls if p < 0]

    gross_profit = sum(wins)
    gross_loss = abs(sum(losses))
    if gross_loss == 0:
        profit_factor = float("inf") if gross_profit > 0 else None
    else:
        profit_factor = gross_profit / gross_loss

    hold_bars = [t.exit_bar_index - t.entry_bar_index for t in trades]
    hold_days = [(t.exit_ts - t.entry_ts).total_seconds() / 86400 for t in trades]

    return {
        "profit_factor": profit_factor,
        "expectancy": sum(t.r_multiple for t in trades) / len(trades),
        "win_rate_pct": len(wins) / len(trades) * 100,
        "avg_win": (sum(wins) / len(wins)) if wins else None,
        "avg_loss": (sum(losses) / len(losses)) if losses else None,
        "largest_win": max(wins) if wins else None,
        "largest_loss": min(losses) if losses else None,
        "max_consecutive_wins": _max_consecutive(pnls, lambda p: p > 0),
        "max_consecutive_losses": _max_consecutive(pnls, lambda p: p < 0),
        "avg_hold_bars": sum(hold_bars) / len(hold_bars),
        "avg_hold_days": sum(hold_days) / len(hold_days),
    }
