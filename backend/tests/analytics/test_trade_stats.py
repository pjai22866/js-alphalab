import pytest

from app.engines.analytics.trade_stats import compute_trade_stats
from tests.analytics.helpers import TRADES

# hand-computed from TRADES: pnls = [100, -100, 400], r_multiples = [2.0, -1.0, 4.0]


def test_trade_stats_hand_computed():
    result = compute_trade_stats(TRADES)

    assert result["profit_factor"] == pytest.approx((100 + 400) / 100)  # 5.0
    assert result["expectancy"] == pytest.approx((2.0 - 1.0 + 4.0) / 3)  # 1.6667
    assert result["win_rate_pct"] == pytest.approx(2 / 3 * 100)  # 66.667%
    assert result["avg_win"] == pytest.approx((100 + 400) / 2)  # 250
    assert result["avg_loss"] == pytest.approx(-100)
    assert result["largest_win"] == pytest.approx(400)
    assert result["largest_loss"] == pytest.approx(-100)
    assert result["max_consecutive_wins"] == 1  # win, loss, win -- no streak of 2
    assert result["max_consecutive_losses"] == 1
    # hold bars: (2-0), (4-3), (7-5) = 2, 1, 2 -> avg 5/3
    assert result["avg_hold_bars"] == pytest.approx(5 / 3)
    # hold days: 2, 1, 2 -> avg 5/3
    assert result["avg_hold_days"] == pytest.approx(5 / 3)


def test_profit_factor_infinite_with_no_losses():
    from app.engines.backtest.ledger import Trade
    from tests.analytics.helpers import _ts
    from datetime import date

    winners_only = [
        Trade(
            symbol="A", direction="long", entry_ts=_ts(date(2024, 1, 1)), entry_price=100.0,
            exit_ts=_ts(date(2024, 1, 2)), exit_price=110.0, qty=1, pnl=10.0, r_multiple=1.0,
            exit_reason="tp", both_touched_bar=False, entry_bar_index=0, exit_bar_index=1,
        )
    ]
    result = compute_trade_stats(winners_only)
    assert result["profit_factor"] == float("inf")


def test_empty_trades_returns_none_values():
    result = compute_trade_stats([])
    assert result["profit_factor"] is None
    assert result["expectancy"] is None
    assert result["max_consecutive_wins"] == 0
