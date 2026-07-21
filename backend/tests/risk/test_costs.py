import pytest

from app.engines.risk.costs import apply_slippage, compute_commission


def test_slippage_long_entry_is_buy_worsens_up():
    assert apply_slippage(100, "long", "entry", slippage_pct=0.5) == pytest.approx(100.5)


def test_slippage_long_exit_is_sell_worsens_down():
    assert apply_slippage(100, "long", "exit", slippage_pct=0.5) == pytest.approx(99.5)


def test_slippage_short_entry_is_sell_worsens_down():
    assert apply_slippage(100, "short", "entry", slippage_pct=0.5) == pytest.approx(99.5)


def test_slippage_short_exit_is_buy_worsens_up():
    assert apply_slippage(100, "short", "exit", slippage_pct=0.5) == pytest.approx(100.5)


def test_commission():
    assert compute_commission(price=100, qty=50, commission_pct=0.03) == pytest.approx(1.5)
