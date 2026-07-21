import math


def compute_position_size(
    capital: float,
    risk_pct: float,
    entry: float,
    stop: float,
    available_capital: float,
    max_open_positions: int,
    current_open_positions: int,
) -> int:
    """Risk-based sizing, capped by available capital and a hard slot limit.
    Ranking which signal wins when slots are scarce (D036, 20d turnover) is
    the backtest event loop's job (Stage 7), not this function's.
    """
    if current_open_positions >= max_open_positions:
        return 0

    risk_per_unit = abs(entry - stop)
    if risk_per_unit <= 0:
        return 0

    risk_amount = capital * (risk_pct / 100)
    qty_by_risk = math.floor(risk_amount / risk_per_unit)
    qty_by_capital = math.floor(available_capital / entry)

    return max(0, min(qty_by_risk, qty_by_capital))
