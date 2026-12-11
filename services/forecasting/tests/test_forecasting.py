from pathlib import Path

import pandas as pd

from app.engine import SEASONAL_NAIVE, evaluate

ROOT = Path(__file__).resolve().parents[3]


def test_chronological_backtest_promotes_model_better_than_naive_on_seed() -> None:
    seed = pd.read_csv(ROOT / "infra/seed/forecasting_seed.csv", parse_dates=["ds"])
    result = evaluate(seed)
    metrics = {item.model: item for item in result.metrics}
    assert result.promoted_model in metrics
    assert result.promoted_model != SEASONAL_NAIVE
    assert metrics[result.promoted_model].mae < metrics[SEASONAL_NAIVE].mae
    assert {"mae", "rmse", "smape"}.issubset(metrics[SEASONAL_NAIVE].model_fields_set)
