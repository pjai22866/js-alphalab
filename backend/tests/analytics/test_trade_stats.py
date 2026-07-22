import pytest

from app.engines.analytics.trade_stats import compute_trade_stats
from tests.analytics.helpers import DIRECTION_TRADES, TRADES

# hand-computed from TRADES: pnls = [100, -100, 400], r_multiples = [2.0, -1.0, 4.0]
# exit_reasons = [tp, sl, tp]; hold bars: A=2 (win), B=1 (loss), C=2 (win)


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
    # winning trades A, C: hold bars 2, 2 -> avg 2; hold days 2, 2 -> avg 2
    assert result["avg_win_duration_bars"] == pytest.approx(2.0)
    assert result["avg_win_duration_days"] == pytest.approx(2.0)
    # losing trade B only: hold bars 1, hold days 1
    assert result["avg_loss_duration_bars"] == pytest.approx(1.0)
    assert result["avg_loss_duration_days"] == pytest.approx(1.0)
    # 3 trades x (commission 1.0 + slippage_cost 0.5) = 4.5
    assert result["total_fees"] == pytest.approx(4.5)
    assert result["exit_reason_breakdown"] == {
        "tp": {"count": 2, "pct": pytest.approx(2 / 3 * 100)},
        "sl": {"count": 1, "pct": pytest.approx(1 / 3 * 100)},
    }
    assert "direction_breakdown" not in result


def test_direction_breakdown_only_present_when_direction_is_both():
    without = compute_trade_stats(TRADES, direction="long")
    assert "direction_breakdown" not in without

    with_both = compute_trade_stats(TRADES, direction="both", starting_capital=100_000.0)
    assert "direction_breakdown" in with_both
    # TRADES is all-long: long side should show all 3 trades, short side empty
    assert with_both["direction_breakdown"]["long"]["count"] == 3
    assert with_both["direction_breakdown"]["short"] == {
        "count": 0,
        "win_rate_pct": None,
        "avg_pnl_pct": None,
    }


def test_direction_breakdown_hand_computed():
    result = compute_trade_stats(DIRECTION_TRADES, direction="both", starting_capital=100_000.0)
    breakdown = result["direction_breakdown"]

    # long: A pnl=100 (win), B pnl=-100 (loss) -> win_rate 50%, avg_pnl_pct = (100-100)/2/100000*100 = 0
    assert breakdown["long"]["count"] == 2
    assert breakdown["long"]["win_rate_pct"] == pytest.approx(50.0)
    assert breakdown["long"]["avg_pnl_pct"] == pytest.approx(0.0)

    # short: D pnl=200 (win, 0.2%), E pnl=-60 (loss, -0.06%) -> win_rate 50%, avg_pnl_pct = 0.07
    assert breakdown["short"]["count"] == 2
    assert breakdown["short"]["win_rate_pct"] == pytest.approx(50.0)
    assert breakdown["short"]["avg_pnl_pct"] == pytest.approx((0.2 - 0.06) / 2)


def test_profit_factor_infinite_with_no_losses():
    from app.engines.backtest.ledger import Trade
    from tests.analytics.helpers import _ts
    from datetime import date

    winners_only = [
        Trade(
            symbol="A", direction="long", entry_ts=_ts(date(2024, 1, 1)), entry_price=100.0,
            exit_ts=_ts(date(2024, 1, 2)), exit_price=110.0, qty=1, pnl=10.0, r_multiple=1.0,
            exit_reason="tp", both_touched_bar=False, entry_bar_index=0, exit_bar_index=1,
            commission=0.1, slippage_cost=0.05,
        )
    ]
    result = compute_trade_stats(winners_only)
    assert result["profit_factor"] == float("inf")
    assert result["avg_loss_duration_bars"] is None
    assert result["avg_loss_duration_days"] is None
    assert result["total_fees"] == pytest.approx(0.15)
    assert result["exit_reason_breakdown"] == {"tp": {"count": 1, "pct": 100.0}}


def test_empty_trades_returns_none_values():
    result = compute_trade_stats([])
    assert result["profit_factor"] is None
    assert result["expectancy"] is None
    assert result["max_consecutive_wins"] == 0
    assert result["avg_win_duration_bars"] is None
    assert result["avg_loss_duration_bars"] is None
    assert result["total_fees"] == 0.0
    assert result["exit_reason_breakdown"] == {}
