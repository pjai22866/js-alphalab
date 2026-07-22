from dataclasses import dataclass, field
from typing import Callable

import pandas as pd

from app.engines.backtest.ledger import Ledger, Trade
from app.engines.backtest.portfolio import Portfolio
from app.engines.backtest.position import Position
from app.engines.backtest.turnover import compute_avg_turnover
from app.engines.indicators import get_indicator
from app.engines.risk.costs import apply_slippage, compute_commission
from app.engines.risk.exits import check_intrabar_exit
from app.engines.risk.sizing import compute_position_size
from app.engines.risk.stops import atr_stop, fixed_stop, swing_stop_series
from app.engines.risk.targets import compute_target
from app.engines.risk.trailing import init_trailing_state, update_trailing_stop
from app.engines.strategy.evaluator import generate_signals
from app.engines.strategy.schema import StrategyConfig

ENGINE_VERSION = "1.0.0"


@dataclass
class SymbolContext:
    df: pd.DataFrame
    ts_to_idx: dict
    entry_long: pd.Series
    exit_long: pd.Series
    entry_short: pd.Series
    exit_short: pd.Series
    avg_turnover: pd.Series
    atr_stop_series: pd.Series | None = None
    swing_stop_long_series: pd.Series | None = None
    swing_stop_short_series: pd.Series | None = None
    trailing_atr_series: pd.Series | None = None


@dataclass
class BacktestResult:
    trades: list[Trade]
    skipped_signals: list[dict]
    equity_points: list[dict]
    engine_version: str = ENGINE_VERSION


def _empty_bool_series(index) -> pd.Series:
    return pd.Series(False, index=index)


def _precompute(
    symbol_data: dict[str, pd.DataFrame],
    config: StrategyConfig,
    htf_data: dict[str, pd.DataFrame] | None,
) -> dict[str, SymbolContext]:
    contexts: dict[str, SymbolContext] = {}
    stop_cfg = config.risk.stop
    trailing_cfg = config.risk.trailing

    for symbol, raw_df in symbol_data.items():
        df = raw_df.sort_values("ts").reset_index(drop=True)
        htf_df = htf_data.get(symbol) if htf_data else None
        signals = generate_signals(df, config, htf_df)

        ctx = SymbolContext(
            df=df,
            ts_to_idx={ts: i for i, ts in enumerate(df["ts"])},
            entry_long=signals.get("entry_long", _empty_bool_series(df.index)),
            exit_long=signals.get("exit_long", _empty_bool_series(df.index)),
            entry_short=signals.get("entry_short", _empty_bool_series(df.index)),
            exit_short=signals.get("exit_short", _empty_bool_series(df.index)),
            avg_turnover=compute_avg_turnover(df),
        )

        if stop_cfg.type == "atr":
            ctx.atr_stop_series = get_indicator("atr")(df, period=stop_cfg.period)[f"atr_{stop_cfg.period}"]
        elif stop_cfg.type == "swing":
            if config.direction in ("long", "both"):
                ctx.swing_stop_long_series = swing_stop_series(
                    df, n=stop_cfg.period, buffer_pct=stop_cfg.buffer_pct, direction="long"
                )
            if config.direction in ("short", "both"):
                ctx.swing_stop_short_series = swing_stop_series(
                    df, n=stop_cfg.period, buffer_pct=stop_cfg.buffer_pct, direction="short"
                )

        if trailing_cfg.enabled:
            ctx.trailing_atr_series = get_indicator("atr")(df, period=trailing_cfg.period)[
                f"atr_{trailing_cfg.period}"
            ]

        contexts[symbol] = ctx

    return contexts


def _build_master_clock(contexts: dict[str, SymbolContext]) -> list:
    all_ts = set()
    for ctx in contexts.values():
        all_ts.update(ctx.df["ts"].tolist())
    return sorted(all_ts)


def _compute_entry_stop(
    ctx: SymbolContext, config: StrategyConfig, direction: str, row_idx: int, entry_price: float
) -> float:
    stop_cfg = config.risk.stop
    if stop_cfg.type == "fixed":
        return fixed_stop(entry_price, stop_cfg.pct, direction)
    if stop_cfg.type == "atr":
        atr_val = ctx.atr_stop_series.iloc[row_idx]
        return atr_stop(entry_price, atr_val, stop_cfg.mult, direction)
    series = ctx.swing_stop_long_series if direction == "long" else ctx.swing_stop_short_series
    return series.iloc[row_idx]


def _build_entry_snapshot(ctx, row_idx, direction, fill_price, stop, target, qty, commission, config) -> dict:
    bar = ctx.df.iloc[row_idx]
    return {
        "signal_bar_close": float(bar["close"]),
        "entry_fill_price": float(fill_price),
        "stop": float(stop),
        "target": float(target),
        "qty": int(qty),
        "commission": float(commission),
        "risk_pct": config.risk.sizing.value,
        "capital": config.risk.capital,
    }


def _close_trade(
    portfolio: Portfolio,
    ledger: Ledger,
    position: Position,
    entry_commission: float,
    entry_slippage_cost: float,
    exit_slippage_cost: float,
    ts,
    fill_price: float,
    reason: str,
    both_touched: bool,
    exit_bar_index: int,
    config: StrategyConfig,
) -> None:
    exit_commission = compute_commission(fill_price, position.qty, config.risk.commission_pct)

    if position.direction == "long":
        proceeds = position.qty * fill_price - exit_commission
        pnl = position.qty * (fill_price - position.entry_price) - entry_commission - exit_commission
    else:
        proceeds = -(position.qty * fill_price + exit_commission)
        pnl = position.qty * (position.entry_price - fill_price) - entry_commission - exit_commission

    risk_per_unit = abs(position.entry_price - position.initial_stop)
    r_multiple = pnl / (risk_per_unit * position.qty) if risk_per_unit > 0 and position.qty else 0.0

    trade = Trade(
        symbol=position.symbol,
        direction=position.direction,
        entry_ts=position.entry_ts,
        entry_price=position.entry_price,
        exit_ts=ts,
        exit_price=fill_price,
        qty=position.qty,
        pnl=pnl,
        r_multiple=r_multiple,
        exit_reason=reason,
        both_touched_bar=both_touched,
        entry_bar_index=position.entry_bar_index,
        exit_bar_index=exit_bar_index,
        commission=entry_commission + exit_commission,
        slippage_cost=entry_slippage_cost + exit_slippage_cost,
        entry_snapshot=position.entry_snapshot,
    )
    ledger.record_trade(trade)
    portfolio.close_position(position.symbol, proceeds, pnl)


def run_backtest(
    symbol_data: dict[str, pd.DataFrame],
    config: StrategyConfig,
    htf_data: dict[str, pd.DataFrame] | None = None,
    on_progress: Callable[[int], None] | None = None,
) -> BacktestResult:
    if config.risk is None:
        raise ValueError("risk config is required to run a backtest")

    contexts = _precompute(symbol_data, config, htf_data)
    master_clock = _build_master_clock(contexts)
    n_bars = len(master_clock)

    portfolio = Portfolio(config.risk.capital)
    ledger = Ledger()
    entry_commissions: dict[str, float] = {}
    entry_slippage_costs: dict[str, float] = {}

    pending_entries: list[tuple[str, str]] = []
    pending_exits: list[str] = []
    last_exit_row_idx: dict[str, int] = {}

    equity_points: list[dict] = []
    last_close_by_symbol: dict[str, float] = {}

    for clock_i, ts in enumerate(master_clock):
        active_symbols = {}
        for symbol, ctx in contexts.items():
            row_idx = ctx.ts_to_idx.get(ts)
            if row_idx is not None:
                active_symbols[symbol] = row_idx

        # --- exit-rule exits queued from previous bar's close fill at THIS bar's open first
        # (freeing slots before new entries are considered) ---
        for symbol in pending_exits:
            if symbol not in active_symbols or not portfolio.has_position(symbol):
                continue
            ctx = contexts[symbol]
            row_idx = active_symbols[symbol]
            bar = ctx.df.iloc[row_idx]
            position = portfolio.positions[symbol]
            raw_price = bar["open"]
            fill_price = apply_slippage(raw_price, position.direction, "exit", config.risk.slippage_pct)
            exit_slippage_cost = abs(fill_price - raw_price) * position.qty
            _close_trade(
                portfolio, ledger, position, entry_commissions.pop(symbol, 0.0),
                entry_slippage_costs.pop(symbol, 0.0), exit_slippage_cost,
                ts, fill_price, "exit_rule", False, row_idx, config,
            )
            last_exit_row_idx[symbol] = row_idx
        pending_exits = []

        # --- fill queued entries at open: slot check + D036 turnover ranking ---
        entries_to_fill = [(s, d) for (s, d) in pending_entries if s in active_symbols]
        available_slots = config.risk.max_open_positions - portfolio.open_count()

        if len(entries_to_fill) > available_slots:
            def _rank_key(item):
                symbol, _ = item
                signal_row_idx = active_symbols[symbol] - 1
                ctx = contexts[symbol]
                turnover_val = (
                    ctx.avg_turnover.iloc[signal_row_idx] if signal_row_idx >= 0 else float("nan")
                )
                if pd.isna(turnover_val):
                    turnover_val = float("-inf")
                return (-turnover_val, symbol)

            entries_to_fill.sort(key=_rank_key)
            to_fill = entries_to_fill[:available_slots] if available_slots > 0 else []
            skipped = entries_to_fill[available_slots:] if available_slots > 0 else entries_to_fill
        else:
            to_fill = entries_to_fill
            skipped = []

        for symbol, _direction in skipped:
            ledger.record_skip(symbol, ts, "skipped: no slot")

        for symbol, direction in to_fill:
            ctx = contexts[symbol]
            row_idx = active_symbols[symbol]
            bar = ctx.df.iloc[row_idx]
            raw_price = bar["open"]
            fill_price = apply_slippage(raw_price, direction, "entry", config.risk.slippage_pct)

            stop = _compute_entry_stop(ctx, config, direction, row_idx, fill_price)
            target = compute_target(fill_price, stop, config.risk.target.ratio, direction)

            qty = compute_position_size(
                capital=config.risk.capital,
                risk_pct=config.risk.sizing.value,
                entry=fill_price,
                stop=stop,
                available_capital=portfolio.cash,
                max_open_positions=config.risk.max_open_positions,
                current_open_positions=portfolio.open_count(),
            )
            if qty <= 0:
                continue

            commission = compute_commission(fill_price, qty, config.risk.commission_pct)
            trailing_state = init_trailing_state(fill_price, stop) if config.risk.trailing.enabled else None
            snapshot = _build_entry_snapshot(ctx, row_idx, direction, fill_price, stop, target, qty, commission, config)

            position = Position(
                symbol=symbol, direction=direction, entry_ts=ts, entry_price=fill_price,
                qty=qty, initial_stop=stop, target=target, current_stop=stop,
                trailing_state=trailing_state, entry_snapshot=snapshot, entry_bar_index=row_idx,
            )
            entry_commissions[symbol] = commission
            entry_slippage_costs[symbol] = abs(fill_price - raw_price) * qty

            cash_delta = -(qty * fill_price + commission) if direction == "long" else (qty * fill_price - commission)
            portfolio.open_position(position, cash_delta)

        pending_entries = []

        # --- intrabar SL/TP check for every currently open position ---
        for symbol in list(portfolio.positions.keys()):
            if symbol not in active_symbols:
                continue
            ctx = contexts[symbol]
            row_idx = active_symbols[symbol]
            bar = ctx.df.iloc[row_idx]
            position = portfolio.positions[symbol]

            bar_dict = {"open": bar["open"], "high": bar["high"], "low": bar["low"]}
            exit_check = check_intrabar_exit(bar_dict, position.current_stop, position.target, position.direction)
            if exit_check is not None:
                raw_price = exit_check["fill_price"]
                fill_price = apply_slippage(raw_price, position.direction, "exit", config.risk.slippage_pct)
                exit_slippage_cost = abs(fill_price - raw_price) * position.qty
                reason = exit_check["exit_reason"]
                if reason == "sl" and position.trailing_state is not None and position.trailing_state.active:
                    reason = "trailing_stop"
                _close_trade(
                    portfolio, ledger, position, entry_commissions.pop(symbol, 0.0),
                    entry_slippage_costs.pop(symbol, 0.0), exit_slippage_cost,
                    ts, fill_price, reason, exit_check["both_touched"], row_idx, config,
                )
                last_exit_row_idx[symbol] = row_idx

        # --- on close: update trailing stops; evaluate exit rules -> queue for next bar open ---
        for symbol in list(portfolio.positions.keys()):
            if symbol not in active_symbols:
                continue
            ctx = contexts[symbol]
            row_idx = active_symbols[symbol]
            bar = ctx.df.iloc[row_idx]
            position = portfolio.positions[symbol]

            if position.trailing_state is not None and ctx.trailing_atr_series is not None:
                atr_val = ctx.trailing_atr_series.iloc[row_idx]
                if not pd.isna(atr_val):
                    initial_risk = abs(position.entry_price - position.initial_stop)
                    position.trailing_state = update_trailing_stop(
                        position.trailing_state, bar["high"], bar["low"], atr_val,
                        config.risk.trailing.mult, position.direction, position.entry_price,
                        config.risk.trailing.activate_after_1r, initial_risk,
                    )
                    position.current_stop = position.trailing_state.current_stop

            exit_signal_series = ctx.exit_long if position.direction == "long" else ctx.exit_short
            if bool(exit_signal_series.iloc[row_idx]):
                pending_exits.append(symbol)

        # --- evaluate entry signals on close -> queue for next bar open (D030) ---
        for symbol, ctx in contexts.items():
            row_idx = active_symbols.get(symbol)
            if row_idx is None or portfolio.has_position(symbol):
                continue
            last_exit = last_exit_row_idx.get(symbol)
            if last_exit is not None and (row_idx - last_exit) <= config.risk.cooldown_bars:
                continue

            if config.direction in ("long", "both") and bool(ctx.entry_long.iloc[row_idx]):
                pending_entries.append((symbol, "long"))
            elif config.direction in ("short", "both") and bool(ctx.entry_short.iloc[row_idx]):
                pending_entries.append((symbol, "short"))

        # --- mark to market; one equity point per calendar day ---
        for symbol, row_idx in active_symbols.items():
            last_close_by_symbol[symbol] = contexts[symbol].df.iloc[row_idx]["close"]

        def _day_of(t):
            return t.tz_convert("Asia/Kolkata").date() if t.tzinfo else t.date()

        is_last_bar = clock_i == n_bars - 1
        day = _day_of(ts)
        next_day = _day_of(master_clock[clock_i + 1]) if not is_last_bar else None

        if is_last_bar or next_day != day:
            equity = portfolio.mark_to_market(last_close_by_symbol)
            equity_points.append({"date": day, "equity": equity})

        if on_progress is not None and (is_last_bar or clock_i % 50 == 0):
            on_progress(int((clock_i + 1) / n_bars * 100))

    return BacktestResult(
        trades=ledger.trades, skipped_signals=ledger.skipped_signals, equity_points=equity_points
    )
