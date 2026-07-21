from typing import Callable

import pandas as pd

ComputeFn = Callable[..., dict[str, pd.Series]]

INDICATOR_REGISTRY: dict[str, ComputeFn] = {}


def register(name: str):
    def decorator(fn: ComputeFn) -> ComputeFn:
        INDICATOR_REGISTRY[name] = fn
        return fn

    return decorator


def get_indicator(name: str) -> ComputeFn:
    return INDICATOR_REGISTRY[name]


def list_indicators() -> list[str]:
    return sorted(INDICATOR_REGISTRY.keys())
