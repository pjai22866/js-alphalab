from pathlib import Path

import pandas as pd
import pytest

FIXTURE_PATH = Path(__file__).parent / "fixtures" / "reliance_daily.csv"


@pytest.fixture
def reliance_daily() -> pd.DataFrame:
    return pd.read_csv(FIXTURE_PATH)
