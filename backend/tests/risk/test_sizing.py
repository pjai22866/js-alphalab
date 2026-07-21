from app.engines.risk.sizing import compute_position_size


def test_sizing_normal_case():
    # risk_amount = 1,000,000 * 1% = 10,000; risk_per_unit = |100-98| = 2
    # qty_by_risk = floor(10000/2) = 5000; qty_by_capital = floor(1,000,000/100) = 10000
    qty = compute_position_size(
        capital=1_000_000, risk_pct=1.0, entry=100, stop=98,
        available_capital=1_000_000, max_open_positions=10, current_open_positions=0,
    )
    assert qty == 5000


def test_sizing_capital_constrained():
    # available_capital much smaller than risk-based qty would need
    qty = compute_position_size(
        capital=1_000_000, risk_pct=1.0, entry=100, stop=98,
        available_capital=50_000, max_open_positions=10, current_open_positions=0,
    )
    # qty_by_risk=5000, qty_by_capital=floor(50000/100)=500 -> capital wins
    assert qty == 500


def test_sizing_blocked_at_max_open_positions():
    qty = compute_position_size(
        capital=1_000_000, risk_pct=1.0, entry=100, stop=98,
        available_capital=1_000_000, max_open_positions=5, current_open_positions=5,
    )
    assert qty == 0


def test_sizing_zero_risk_per_unit_returns_zero():
    qty = compute_position_size(
        capital=1_000_000, risk_pct=1.0, entry=100, stop=100,
        available_capital=1_000_000, max_open_positions=10, current_open_positions=0,
    )
    assert qty == 0
