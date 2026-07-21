import pytest

from app.engines.risk.exits import check_intrabar_exit


# --- Long side ---

def test_long_sl_only_touched():
    bar = {"open": 100, "high": 105, "low": 93}
    result = check_intrabar_exit(bar, stop=95, target=110, direction="long")
    assert result == {"exit_reason": "sl", "fill_price": 95, "both_touched": False, "gapped": False}


def test_long_tp_only_touched():
    bar = {"open": 100, "high": 112, "low": 98}
    result = check_intrabar_exit(bar, stop=95, target=110, direction="long")
    assert result == {"exit_reason": "tp", "fill_price": 110, "both_touched": False, "gapped": False}


def test_long_both_touched_sl_wins_pessimistic():
    bar = {"open": 100, "high": 112, "low": 93}
    result = check_intrabar_exit(bar, stop=95, target=110, direction="long")
    assert result["exit_reason"] == "sl"
    assert result["both_touched"] is True
    assert result["fill_price"] == pytest.approx(95)


def test_long_gap_through_stop_fills_at_open_not_stop():
    # open already below the stop -- loss beyond 1R must show honestly
    bar = {"open": 90, "high": 91, "low": 88}
    result = check_intrabar_exit(bar, stop=95, target=110, direction="long")
    assert result["exit_reason"] == "sl"
    assert result["gapped"] is True
    assert result["fill_price"] == pytest.approx(90)


def test_long_no_touch_returns_none():
    bar = {"open": 100, "high": 105, "low": 98}
    assert check_intrabar_exit(bar, stop=95, target=110, direction="long") is None


def test_long_same_bar_entry_and_stop_out_allowed():
    # D035: nothing special required -- the entry bar itself can also stop out
    entry_bar = {"open": 100, "high": 101, "low": 94}
    result = check_intrabar_exit(entry_bar, stop=95, target=110, direction="long")
    assert result["exit_reason"] == "sl"


# --- Short side (mirrored) ---

def test_short_sl_only_touched():
    bar = {"open": 100, "high": 107, "low": 95}
    result = check_intrabar_exit(bar, stop=105, target=90, direction="short")
    assert result == {"exit_reason": "sl", "fill_price": 105, "both_touched": False, "gapped": False}


def test_short_tp_only_touched():
    bar = {"open": 100, "high": 103, "low": 88}
    result = check_intrabar_exit(bar, stop=105, target=90, direction="short")
    assert result == {"exit_reason": "tp", "fill_price": 90, "both_touched": False, "gapped": False}


def test_short_both_touched_sl_wins_pessimistic():
    bar = {"open": 100, "high": 107, "low": 88}
    result = check_intrabar_exit(bar, stop=105, target=90, direction="short")
    assert result["exit_reason"] == "sl"
    assert result["both_touched"] is True
    assert result["fill_price"] == pytest.approx(105)


def test_short_gap_through_stop_fills_at_open_not_stop():
    bar = {"open": 110, "high": 112, "low": 108}
    result = check_intrabar_exit(bar, stop=105, target=90, direction="short")
    assert result["exit_reason"] == "sl"
    assert result["gapped"] is True
    assert result["fill_price"] == pytest.approx(110)


def test_short_no_touch_returns_none():
    bar = {"open": 100, "high": 103, "low": 95}
    assert check_intrabar_exit(bar, stop=105, target=90, direction="short") is None
