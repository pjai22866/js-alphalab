import pandas as pd

from app.engines.strategy.operators import (
    crosses_above,
    crosses_below,
    eq,
    falling,
    gt,
    gte,
    lt,
    lte,
    rising,
)


def test_gt_lt_gte_lte_eq():
    left = pd.Series([1, 2, 3, 4])
    right = pd.Series([2, 2, 2, 2])
    assert gt(left, right).tolist() == [False, False, True, True]
    assert lt(left, right).tolist() == [True, False, False, False]
    assert gte(left, right).tolist() == [False, True, True, True]
    assert lte(left, right).tolist() == [True, True, False, False]
    assert eq(left, right).tolist() == [False, True, False, False]


def test_crosses_above():
    left = pd.Series([1, 3, 2, 5])
    right = pd.Series([2, 2, 2, 2])
    # bar0: 1<2 (no prior data, NaN shift -> False); bar1: 3>2 & prev(1<=2) -> True
    # bar2: 2==2 -> not > -> False; bar3: 5>2 & prev(2<=2) -> True
    assert crosses_above(left, right).tolist() == [False, True, False, True]


def test_crosses_below():
    left = pd.Series([3, 1, 2, 0])
    right = pd.Series([2, 2, 2, 2])
    # bar0: 3>2 (no prior -> False); bar1: 1<2 & prev(3>=2) -> True
    # bar2: 2==2 -> not < -> False; bar3: 0<2 & prev(2>=2) -> True
    assert crosses_below(left, right).tolist() == [False, True, False, True]


def test_crosses_above_with_constant_right():
    left = pd.Series([5, 9, 11, 8, 12])
    result = crosses_above(left, 10)
    # bar0: 5<10 no prior -> False; bar1: 9<10 -> False; bar2: 11>10 & prev(9<=10) -> True
    # bar3: 8<10 -> False; bar4: 12>10 & prev(8<=10) -> True
    assert result.tolist() == [False, False, True, False, True]


def test_rising_n_bars():
    # strictly increasing for 3 consecutive bars starting at index 3
    left = pd.Series([5, 4, 3, 4, 5, 6, 5])
    result = rising(left, bars=3)
    # diffs:      [NaN, -1, -1, 1, 1, 1, -1]
    # diff>0:     [F,   F,  F, T, T, T,  F]
    # rolling(3)==3 True only where 3 consecutive diff>0: index 5 (bars 3,4,5 all True)
    assert result.tolist() == [False, False, False, False, False, True, False]


def test_falling_n_bars():
    left = pd.Series([1, 2, 3, 2, 1, 0, 1])
    result = falling(left, bars=3)
    # diffs:      [NaN, 1, 1, -1, -1, -1, 1]
    # diff<0:     [F,   F, F,  T,  T,  T, F]
    assert result.tolist() == [False, False, False, False, False, True, False]
