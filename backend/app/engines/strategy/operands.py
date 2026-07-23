import pandas as pd

from app.engines.indicators import get_indicator
from app.engines.strategy.schema import Operand

PRIMARY_FIELD = {
    "ema": lambda period=None, **_: f"ema_{period}",
    "sma": lambda period=None, **_: f"sma_{period}",
    "vwma": lambda period=None, **_: f"vwma_{period}",
    "rsi": lambda period=None, **_: f"rsi_{period}",
    "atr": lambda period=None, **_: f"atr_{period}",
    "adx": lambda period=None, **_: f"adx_{period}",
    "macd": lambda **_: "macd",
    "bollinger": lambda **_: "bb_mid",
    "obv": lambda **_: "obv",
    "supertrend": lambda **_: "st_line",
}


def resolve_operand(df: pd.DataFrame, operand: Operand, indicator_cache: dict) -> pd.Series | float:
    if operand.const is not None:
        return float(operand.const)

    if operand.price is not None:
        return df[operand.price]

    params = {}
    if operand.period is not None:
        params["period"] = operand.period
    if operand.mult is not None:
        params["mult"] = operand.mult
    if operand.source is not None:
        params["source"] = operand.source

    cache_key = (operand.ind, tuple(sorted(params.items())))
    if cache_key not in indicator_cache:
        indicator_cache[cache_key] = get_indicator(operand.ind)(df, **params)
    columns = indicator_cache[cache_key]

    if operand.field:
        return columns[operand.field]

    return columns[PRIMARY_FIELD[operand.ind](**params)]
