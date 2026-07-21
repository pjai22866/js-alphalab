from dataclasses import dataclass


@dataclass
class TrailingState:
    extreme_price: float  # highest high (long) or lowest low (short) since entry
    active: bool
    current_stop: float


def init_trailing_state(entry_price: float, initial_stop: float) -> TrailingState:
    return TrailingState(extreme_price=entry_price, active=False, current_stop=initial_stop)


def update_trailing_stop(
    state: TrailingState,
    bar_high: float,
    bar_low: float,
    atr_value: float,
    mult: float,
    direction: str,
    entry_price: float,
    activate_after_1r: bool,
    initial_risk_per_unit: float,
) -> TrailingState:
    """One bar-close update of the chandelier trail (D034). Uses the live/current
    ATR each call (not frozen at entry -- that freezing rule applies only to the
    ATR stop *type*, not to trailing). The trail only ever ratchets in the
    trader's favor: never down for longs, never up for shorts.
    """
    if direction == "long":
        new_extreme = max(state.extreme_price, bar_high)
    else:
        new_extreme = min(state.extreme_price, bar_low)

    active = state.active
    if not active:
        if not activate_after_1r:
            active = True
        else:
            favorable_move = (
                new_extreme - entry_price if direction == "long" else entry_price - new_extreme
            )
            active = favorable_move >= initial_risk_per_unit

    if not active:
        return TrailingState(extreme_price=new_extreme, active=False, current_stop=state.current_stop)

    if direction == "long":
        candidate = new_extreme - mult * atr_value
        new_stop = max(state.current_stop, candidate)
    else:
        candidate = new_extreme + mult * atr_value
        new_stop = min(state.current_stop, candidate)

    return TrailingState(extreme_price=new_extreme, active=True, current_stop=new_stop)
