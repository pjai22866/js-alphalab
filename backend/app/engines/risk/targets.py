def compute_target(entry: float, stop: float, rr_ratio: float, direction: str) -> float:
    risk_per_unit = abs(entry - stop)
    if direction == "long":
        return entry + rr_ratio * risk_per_unit
    return entry - rr_ratio * risk_per_unit
