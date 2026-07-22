from datetime import date
from zoneinfo import ZoneInfo

import pandas as pd

from app.engines.backtest.ledger import Trade

IST = ZoneInfo("Asia/Kolkata")

STARTING_CAPITAL = 100_000.0

# 10 days, deliberately chosen so max drawdown, recovery, and exposure are all
# easy to trace by hand.
EQUITY_POINTS = [
    {"date": date(2024, 1, 1), "equity": 100_000.0},
    {"date": date(2024, 1, 2), "equity": 105_000.0},
    {"date": date(2024, 1, 3), "equity": 103_000.0},
    {"date": date(2024, 1, 4), "equity": 108_000.0},
    {"date": date(2024, 1, 5), "equity": 106_000.0},
    {"date": date(2024, 1, 6), "equity": 110_000.0},
    {"date": date(2024, 1, 7), "equity": 107_000.0},
    {"date": date(2024, 1, 8), "equity": 112_000.0},
    {"date": date(2024, 1, 9), "equity": 109_000.0},
    {"date": date(2024, 1, 10), "equity": 115_000.0},
]


def _ts(d: date) -> pd.Timestamp:
    return pd.Timestamp(d, tz=IST).replace(hour=9, minute=15)


TRADES = [
    Trade(
        symbol="A", direction="long",
        entry_ts=_ts(date(2024, 1, 1)), entry_price=100.0,
        exit_ts=_ts(date(2024, 1, 3)), exit_price=110.0,
        qty=10, pnl=100.0, r_multiple=2.0, exit_reason="tp",
        both_touched_bar=False, entry_bar_index=0, exit_bar_index=2,
        commission=1.0, slippage_cost=0.5,
    ),
    Trade(
        symbol="B", direction="long",
        entry_ts=_ts(date(2024, 1, 4)), entry_price=200.0,
        exit_ts=_ts(date(2024, 1, 5)), exit_price=180.0,
        qty=5, pnl=-100.0, r_multiple=-1.0, exit_reason="sl",
        both_touched_bar=False, entry_bar_index=3, exit_bar_index=4,
        commission=1.0, slippage_cost=0.5,
    ),
    Trade(
        symbol="C", direction="long",
        entry_ts=_ts(date(2024, 1, 6)), entry_price=50.0,
        exit_ts=_ts(date(2024, 1, 8)), exit_price=70.0,
        qty=20, pnl=400.0, r_multiple=4.0, exit_reason="tp",
        both_touched_bar=False, entry_bar_index=5, exit_bar_index=7,
        commission=1.0, slippage_cost=0.5,
    ),
]

# A direction-mixed set for direction_breakdown tests -- kept separate from
# TRADES so the well-established win/loss/exit_reason assertions elsewhere
# don't have to account for a short-side trade.
DIRECTION_TRADES = [
    Trade(
        symbol="A", direction="long",
        entry_ts=_ts(date(2024, 1, 1)), entry_price=100.0,
        exit_ts=_ts(date(2024, 1, 3)), exit_price=110.0,
        qty=10, pnl=100.0, r_multiple=2.0, exit_reason="tp",
        both_touched_bar=False, entry_bar_index=0, exit_bar_index=2,
        commission=1.0, slippage_cost=0.5,
    ),
    Trade(
        symbol="B", direction="long",
        entry_ts=_ts(date(2024, 1, 4)), entry_price=200.0,
        exit_ts=_ts(date(2024, 1, 5)), exit_price=180.0,
        qty=5, pnl=-100.0, r_multiple=-1.0, exit_reason="sl",
        both_touched_bar=False, entry_bar_index=3, exit_bar_index=4,
        commission=1.0, slippage_cost=0.5,
    ),
    Trade(
        symbol="D", direction="short",
        entry_ts=_ts(date(2024, 1, 6)), entry_price=50.0,
        exit_ts=_ts(date(2024, 1, 8)), exit_price=40.0,
        qty=20, pnl=200.0, r_multiple=2.0, exit_reason="tp",
        both_touched_bar=False, entry_bar_index=5, exit_bar_index=7,
        commission=1.0, slippage_cost=0.5,
    ),
    Trade(
        symbol="E", direction="short",
        entry_ts=_ts(date(2024, 1, 8)), entry_price=60.0,
        exit_ts=_ts(date(2024, 1, 9)), exit_price=66.0,
        qty=10, pnl=-60.0, r_multiple=-1.0, exit_reason="sl",
        both_touched_bar=False, entry_bar_index=7, exit_bar_index=8,
        commission=1.0, slippage_cost=0.5,
    ),
]
