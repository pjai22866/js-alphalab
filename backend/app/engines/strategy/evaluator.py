import pandas as pd

from app.engines.strategy.operands import resolve_operand
from app.engines.strategy.operators import BINARY_OPERATORS, UNARY_OPERATORS
from app.engines.strategy.schema import AnyGroup, Condition, HTFFilter, RuleGroup, StrategyConfig


class EvalContext:
    """Tracks resolved indicator series (avoiding recompute) and accumulates a
    NaN mask across every operand touched during rule evaluation, so warmup
    bars can be counted and forced to False (D019 / warmup-skip reporting).
    """

    def __init__(self, df: pd.DataFrame):
        self.df = df
        self.indicator_cache: dict = {}
        self.nan_mask = pd.Series(False, index=df.index)

    def resolve(self, operand):
        value = resolve_operand(self.df, operand, self.indicator_cache)
        if isinstance(value, pd.Series):
            self.nan_mask = self.nan_mask | value.isna()
        return value


def evaluate_condition(context: EvalContext, condition: Condition) -> pd.Series:
    left = context.resolve(condition.left)

    if condition.op in UNARY_OPERATORS:
        return UNARY_OPERATORS[condition.op](left, condition.bars)

    right = context.resolve(condition.right)
    return BINARY_OPERATORS[condition.op](left, right)


def evaluate_rule_group(context: EvalContext, rule_group: RuleGroup) -> pd.Series:
    combined: pd.Series | None = None

    for item in rule_group.all:
        if isinstance(item, AnyGroup):
            any_results = [evaluate_condition(context, cond) for cond in item.any]
            group_result = any_results[0]
            for r in any_results[1:]:
                group_result = group_result | r
        else:
            group_result = evaluate_condition(context, item)

        combined = group_result if combined is None else combined & group_result

    if combined is None:
        return pd.Series(True, index=context.df.index)
    return combined


def evaluate_htf_filter(df: pd.DataFrame, htf_df: pd.DataFrame, htf_filter: HTFFilter) -> pd.Series:
    """Evaluates one HTF gate on the last CLOSED higher-timeframe candle only
    (D019). A lower-tf bar at time T is matched against the HTF bar whose
    `available_from` (= the *next* HTF bar's open time, i.e. when it actually
    closes) is <= T -- never the HTF bar merely *open* by T, which would leak
    same-period future information. Driven by real data gaps via
    merge_asof, not an assumed calendar.

    Called once per entry in config.htf_filters (see generate_signals) --
    presence in that list is what makes a gate active, there's no separate
    enabled flag to check here.
    """
    htf_context = EvalContext(htf_df)
    htf_signal = evaluate_rule_group(htf_context, RuleGroup(all=htf_filter.all))

    htf_table = htf_df[["ts"]].copy().reset_index(drop=True)
    htf_table["htf_signal"] = htf_signal.reset_index(drop=True).values
    htf_table = htf_table.sort_values("ts").reset_index(drop=True)
    htf_table["available_from"] = htf_table["ts"].shift(-1)
    htf_table = htf_table.dropna(subset=["available_from"])

    lower_table = df[["ts"]].copy().reset_index()
    lower_table = lower_table.sort_values("ts")

    merged = pd.merge_asof(
        lower_table,
        htf_table[["available_from", "htf_signal"]],
        left_on="ts",
        right_on="available_from",
        direction="backward",
    )
    merged["htf_signal"] = merged["htf_signal"].fillna(False)
    merged = merged.set_index("index").sort_index()
    return merged["htf_signal"].astype(bool)


def generate_signals(
    df: pd.DataFrame,
    config: StrategyConfig,
    htf_data: dict[str, pd.DataFrame] | None = None,
    exit_df: pd.DataFrame | None = None,
) -> dict:
    """`htf_data` maps HTF timeframe -> that timeframe's candle frame for this
    symbol (only the timeframes referenced in config.htf_filters need to be
    present). Every configured HTF filter must pass -- gates are ANDed
    together, so an entry only fires when all of them agree. If a symbol is
    missing data for a configured HTF timeframe, that gate can't be verified
    and fails safe (no entries for this symbol) rather than being silently
    skipped -- consistent with never trading on an unconfirmed condition.

    `exit_df` is the (optional, finer-or-equal) exit_timeframe frame. When
    provided, exit_long/exit_short are evaluated against their own EvalContext
    over exit_df instead of the base df -- a separate frame with its own
    indicator values and its own warmup/NaN mask, since it's a different
    timeframe with a different index. When exit_df is None (the default,
    exit_timeframe unset or equal to timeframe), exit rules evaluate exactly
    as before: same context, same df, same mask as entry rules.
    """
    context = EvalContext(df)

    htf_gate = pd.Series(True, index=df.index)
    for hf in config.htf_filters:
        htf_df = htf_data.get(hf.timeframe) if htf_data else None
        if htf_df is None:
            htf_gate = pd.Series(False, index=df.index)
            break
        htf_gate = htf_gate & evaluate_htf_filter(df, htf_df, hf)

    exit_context = EvalContext(exit_df) if exit_df is not None else context

    result: dict = {}

    if config.entry_long is not None:
        raw = evaluate_rule_group(context, config.entry_long)
        signal = raw & htf_gate
        result["entry_long"] = signal.where(~context.nan_mask, False)

    if config.exit_long is not None:
        signal = evaluate_rule_group(exit_context, config.exit_long)
        result["exit_long"] = signal.where(~exit_context.nan_mask, False)

    if config.entry_short is not None:
        raw = evaluate_rule_group(context, config.entry_short)
        signal = raw & htf_gate
        result["entry_short"] = signal.where(~context.nan_mask, False)

    if config.exit_short is not None:
        signal = evaluate_rule_group(exit_context, config.exit_short)
        result["exit_short"] = signal.where(~exit_context.nan_mask, False)

    result["warmup_skipped"] = int(context.nan_mask.sum())
    return result
