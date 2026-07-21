def apply_slippage(price: float, direction: str, leg: str, slippage_pct: float) -> float:
    """Slippage always worsens the fill for the trader:
    long entry / short exit are buys -> price moves up against us.
    long exit / short entry are sells -> price moves down against us.
    """
    factor = slippage_pct / 100
    is_buy = (direction == "long" and leg == "entry") or (direction == "short" and leg == "exit")
    if is_buy:
        return price * (1 + factor)
    return price * (1 - factor)


def compute_commission(price: float, qty: float, commission_pct: float) -> float:
    return price * qty * (commission_pct / 100)
