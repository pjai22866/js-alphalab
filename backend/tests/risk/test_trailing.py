import pytest

from app.engines.risk.trailing import init_trailing_state, update_trailing_stop


def test_trailing_immediate_activation_long_ratchets_up_never_down():
    state = init_trailing_state(entry_price=100, initial_stop=95)

    # bar1: high=110 -> extreme=110, candidate=110-2*2=106, stop=max(95,106)=106
    state = update_trailing_stop(
        state, bar_high=110, bar_low=105, atr_value=2, mult=2, direction="long",
        entry_price=100, activate_after_1r=False, initial_risk_per_unit=5,
    )
    assert state.active is True
    assert state.current_stop == pytest.approx(106)

    # bar2: high=108 (lower) -> extreme stays 110, stop must NOT move down
    state = update_trailing_stop(
        state, bar_high=108, bar_low=104, atr_value=2, mult=2, direction="long",
        entry_price=100, activate_after_1r=False, initial_risk_per_unit=5,
    )
    assert state.current_stop == pytest.approx(106)

    # bar3: high=120 -> new extreme, stop ratchets up to 116
    state = update_trailing_stop(
        state, bar_high=120, bar_low=115, atr_value=2, mult=2, direction="long",
        entry_price=100, activate_after_1r=False, initial_risk_per_unit=5,
    )
    assert state.current_stop == pytest.approx(116)


def test_trailing_activate_after_1r_long():
    state = init_trailing_state(entry_price=100, initial_stop=95)  # risk = 5

    # bar1: high=103 -> favorable move = 3 < 5R -> stays inactive, stop unchanged at 95
    state = update_trailing_stop(
        state, bar_high=103, bar_low=101, atr_value=2, mult=2, direction="long",
        entry_price=100, activate_after_1r=True, initial_risk_per_unit=5,
    )
    assert state.active is False
    assert state.current_stop == pytest.approx(95)

    # bar2: high=106 -> favorable move = 6 >= 5R -> activates, stop = max(95, 106-4)=102
    state = update_trailing_stop(
        state, bar_high=106, bar_low=104, atr_value=2, mult=2, direction="long",
        entry_price=100, activate_after_1r=True, initial_risk_per_unit=5,
    )
    assert state.active is True
    assert state.current_stop == pytest.approx(102)

    # bar3: high=104 (lower) -> stop must not move down
    state = update_trailing_stop(
        state, bar_high=104, bar_low=101, atr_value=2, mult=2, direction="long",
        entry_price=100, activate_after_1r=True, initial_risk_per_unit=5,
    )
    assert state.current_stop == pytest.approx(102)


def test_trailing_immediate_activation_short_ratchets_down_never_up():
    state = init_trailing_state(entry_price=100, initial_stop=105)

    # bar1: low=90 -> extreme=90, candidate=90+2*2=94, stop=min(105,94)=94
    state = update_trailing_stop(
        state, bar_high=95, bar_low=90, atr_value=2, mult=2, direction="short",
        entry_price=100, activate_after_1r=False, initial_risk_per_unit=5,
    )
    assert state.current_stop == pytest.approx(94)

    # bar2: low=92 (higher, less extreme) -> stop must NOT move up
    state = update_trailing_stop(
        state, bar_high=96, bar_low=92, atr_value=2, mult=2, direction="short",
        entry_price=100, activate_after_1r=False, initial_risk_per_unit=5,
    )
    assert state.current_stop == pytest.approx(94)

    # bar3: low=80 -> new extreme, stop ratchets down to 84
    state = update_trailing_stop(
        state, bar_high=85, bar_low=80, atr_value=2, mult=2, direction="short",
        entry_price=100, activate_after_1r=False, initial_risk_per_unit=5,
    )
    assert state.current_stop == pytest.approx(84)
