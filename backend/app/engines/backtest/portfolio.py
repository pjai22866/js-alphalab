from app.engines.backtest.position import Position


class Portfolio:
    """Generic cash ledger + open-positions map. Direction-aware amounts
    (buy vs sell, long vs short) are computed by the engine and passed in
    as signed cash deltas -- this class just tracks the resulting state.
    """

    def __init__(self, starting_capital: float):
        self.starting_capital = starting_capital
        self.cash = starting_capital
        self.positions: dict[str, Position] = {}
        self.realized_pnl = 0.0

    def open_position(self, position: Position, cash_delta: float) -> None:
        self.cash += cash_delta
        self.positions[position.symbol] = position

    def close_position(self, symbol: str, cash_delta: float, pnl: float) -> None:
        self.cash += cash_delta
        self.realized_pnl += pnl
        del self.positions[symbol]

    def has_position(self, symbol: str) -> bool:
        return symbol in self.positions

    def open_count(self) -> int:
        return len(self.positions)

    def mark_to_market(self, last_close_by_symbol: dict[str, float]) -> float:
        """Long: cash already reflects the purchase cost, so add current value.
        Short: cash already reflects the sale proceeds, so subtract the current
        cost to buy back (an outstanding liability)."""
        equity = self.cash
        for symbol, position in self.positions.items():
            close = last_close_by_symbol.get(symbol)
            if close is None:
                continue
            if position.direction == "long":
                equity += position.qty * close
            else:
                equity -= position.qty * close
        return equity
