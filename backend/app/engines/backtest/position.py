from dataclasses import dataclass, field

import pandas as pd

from app.engines.risk.trailing import TrailingState


@dataclass
class Position:
    symbol: str
    direction: str
    entry_ts: pd.Timestamp
    entry_price: float
    qty: int
    initial_stop: float
    target: float
    current_stop: float
    trailing_state: TrailingState | None = None
    entry_snapshot: dict = field(default_factory=dict)
    entry_bar_index: int = 0
