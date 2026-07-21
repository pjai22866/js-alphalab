from pathlib import Path

import pandas as pd
import pytest

FIXTURES = Path(__file__).parent / "fixtures"


def _load(name: str) -> pd.DataFrame:
    df = pd.read_csv(FIXTURES / name)
    df["ts"] = pd.to_datetime(df["ts"])
    return df


@pytest.fixture
def reliance_daily() -> pd.DataFrame:
    return _load("reliance_daily_full.csv")


@pytest.fixture
def three60one_daily() -> pd.DataFrame:
    return _load("360one_daily.csv")


@pytest.fixture
def three60one_1h() -> pd.DataFrame:
    return _load("360one_1h.csv")
