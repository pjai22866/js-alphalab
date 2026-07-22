from dataclasses import dataclass, field

import pandas as pd


@dataclass
class Trade:
    symbol: str
    direction: str
    entry_ts: pd.Timestamp
    entry_price: float
    exit_ts: pd.Timestamp
    exit_price: float
    qty: int
    pnl: float
    r_multiple: float
    exit_reason: str
    both_touched_bar: bool
    entry_bar_index: int
    exit_bar_index: int
    commission: float
    slippage_cost: float
    entry_snapshot: dict = field(default_factory=dict)


class Ledger:
    def __init__(self):
        self.trades: list[Trade] = []
        self.skipped_signals: list[dict] = []

    def record_trade(self, trade: Trade) -> None:
        self.trades.append(trade)

    def record_skip(self, symbol: str, ts: pd.Timestamp, reason: str) -> None:
        self.skipped_signals.append({"symbol": symbol, "ts": ts, "reason": reason})
