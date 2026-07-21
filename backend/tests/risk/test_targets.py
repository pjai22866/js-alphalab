import pytest

from app.engines.risk.targets import compute_target


def test_target_long():
    # risk = |100-98| = 2, rr=2 -> target = 100 + 2*2 = 104
    assert compute_target(entry=100, stop=98, rr_ratio=2, direction="long") == pytest.approx(104)


def test_target_short():
    # risk = |100-102| = 2, rr=2 -> target = 100 - 2*2 = 96
    assert compute_target(entry=100, stop=102, rr_ratio=2, direction="short") == pytest.approx(96)


def test_target_different_rr():
    assert compute_target(entry=50, stop=45, rr_ratio=3, direction="long") == pytest.approx(65)
