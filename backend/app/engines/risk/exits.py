def check_intrabar_exit(bar: dict, stop: float, target: float, direction: str) -> dict | None:
    """Checks whether one bar's OHLC triggers SL/TP. Implements the D033
    honesty rules: if both SL and TP are touched in the same bar, SL wins
    (pessimistic) and the trade is marked both_touched; a gap through the
    stop fills at the actual open price, not the stop price, so losses
    beyond 1R show up honestly. Stateless -- same-bar entry-and-stop-out
    (D035) needs no special handling here, it's just another call.
    """
    o, h, low = bar["open"], bar["high"], bar["low"]

    if direction == "long":
        stop_touched = bool(low <= stop)
        target_touched = bool(h >= target)
    else:
        stop_touched = bool(h >= stop)
        target_touched = bool(low <= target)

    if not stop_touched and not target_touched:
        return None

    both_touched = stop_touched and target_touched

    if stop_touched:
        gapped = bool((o <= stop) if direction == "long" else (o >= stop))
        fill_price = o if gapped else stop
        return {
            "exit_reason": "sl",
            "fill_price": fill_price,
            "both_touched": both_touched,
            "gapped": gapped,
        }

    return {
        "exit_reason": "tp",
        "fill_price": target,
        "both_touched": False,
        "gapped": False,
    }
