import numpy as np

DEFAULT_BINS = 12


def compute_pnl_distribution(trades: list, starting_capital: float, bins: int = DEFAULT_BINS) -> list[dict]:
    """Binned histogram of trade P&L as % of starting capital -- same basis
    as net_pnl_pct, so it reads on a consistent scale with the run's
    headline number rather than the per-trade R-multiple."""
    if not trades or not starting_capital:
        return []

    pnl_pcts = [t.pnl / starting_capital * 100 for t in trades]
    counts, edges = np.histogram(pnl_pcts, bins=bins)

    return [
        {"bucket_min": float(edges[i]), "bucket_max": float(edges[i + 1]), "count": int(counts[i])}
        for i in range(len(counts))
    ]
