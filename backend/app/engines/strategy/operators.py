import pandas as pd


def gt(left, right):
    return left > right


def lt(left, right):
    return left < right


def gte(left, right):
    return left >= right


def lte(left, right):
    return left <= right


def eq(left, right):
    return left == right


def crosses_above(left, right):
    left_prev = left.shift(1) if isinstance(left, pd.Series) else left
    right_prev = right.shift(1) if isinstance(right, pd.Series) else right
    return (left > right) & (left_prev <= right_prev)


def crosses_below(left, right):
    left_prev = left.shift(1) if isinstance(left, pd.Series) else left
    right_prev = right.shift(1) if isinstance(right, pd.Series) else right
    return (left < right) & (left_prev >= right_prev)


def rising(left: pd.Series, bars: int) -> pd.Series:
    return left.diff().gt(0).rolling(window=bars).sum() == bars


def falling(left: pd.Series, bars: int) -> pd.Series:
    return left.diff().lt(0).rolling(window=bars).sum() == bars


BINARY_OPERATORS = {
    "gt": gt,
    "lt": lt,
    "gte": gte,
    "lte": lte,
    "eq": eq,
    "crosses_above": crosses_above,
    "crosses_below": crosses_below,
}

UNARY_OPERATORS = {"rising": rising, "falling": falling}
