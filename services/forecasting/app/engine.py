from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, cast

import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor
from mlforecast import MLForecast
from mlforecast.lag_transforms import RollingMean
from statsforecast import StatsForecast
from statsforecast.models import AutoETS

from app.data import validate_long_format
from app.schemas import ForecastPoint, ModelMetrics

SEASONAL_NAIVE = "naive_seasonal"
AUTO_ETS = "AutoETS"
LIGHTGBM = "LightGBM"
HOLDOUT_DAYS = 14
MIN_HISTORY_DAYS = 43


@dataclass(frozen=True)
class Evaluation:
    metrics: list[ModelMetrics]
    promoted_model: str
    absolute_errors: list[float]


def _scores(actual: np.ndarray, predicted: np.ndarray) -> ModelMetrics:
    errors = predicted - actual
    denominator = np.abs(actual) + np.abs(predicted)
    smape = float(np.mean(np.divide(2 * np.abs(errors), denominator, out=np.zeros_like(errors), where=denominator != 0)) * 100)
    return ModelMetrics(
        model="",
        mae=float(np.mean(np.abs(errors))),
        rmse=float(np.sqrt(np.mean(errors**2))),
        smape=smape,
    )


def _future_dates(series: pd.DataFrame, horizon: int) -> pd.DataFrame:
    last_date = pd.Timestamp(series["ds"].max())
    return pd.DataFrame(
        {
            "unique_id": series["unique_id"].iloc[0],
            "ds": pd.date_range(last_date + pd.Timedelta(days=1), periods=horizon, freq="D"),
            "promo": False,
        }
    )


def _naive_prediction(train: pd.DataFrame, horizon: int) -> np.ndarray:
    history = train["y"].to_numpy(dtype=float)
    return np.resize(history[-7:], horizon)


def _ets_prediction(train: pd.DataFrame, horizon: int) -> np.ndarray:
    model = StatsForecast(models=[AutoETS(season_length=7)], freq="D", n_jobs=1)
    forecast = cast(
        pd.DataFrame,
        cast(Any, model).forecast(df=train[["unique_id", "ds", "y"]], h=horizon),
    )
    return forecast[AUTO_ETS].to_numpy(dtype=float)


def _new_mlforecast() -> MLForecast:
    # Shallow deterministic LightGBM keeps the local/CI demo fast and reproducible.
    regressor = LGBMRegressor(
        n_estimators=80,
        learning_rate=0.05,
        num_leaves=7,
        max_depth=3,
        min_child_samples=5,
        random_state=17,
        deterministic=True,
        force_col_wise=True,
        verbosity=-1,
        n_jobs=1,
    )
    return MLForecast(
        # LightGBM's scikit-learn estimator type differs slightly from MLForecast's stubs.
        models=cast(Any, {LIGHTGBM: regressor}),
        freq="D",
        lags=[7, 14, 28],
        lag_transforms=cast(Any, {7: [RollingMean(window_size=7)]}),
        date_features=["dayofweek", "month"],
    )


def _ml_prediction(train: pd.DataFrame, future: pd.DataFrame) -> np.ndarray:
    model = _new_mlforecast()
    # Promo is a known dynamic exogenous feature; future promo flags default to false
    # unless supplied in the explicitly provided future covariate table.
    typed_model = cast(Any, model)
    typed_model.fit(
        train[["unique_id", "ds", "y", "promo"]],
        id_col="unique_id",
        time_col="ds",
        target_col="y",
        static_features=[],
    )
    prediction = cast(
        pd.DataFrame,
        typed_model.predict(h=len(future), X_df=future[["unique_id", "ds", "promo"]]),
    )
    return prediction[LIGHTGBM].to_numpy(dtype=float)


def _chronological_holdout(frame: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    train_parts: list[pd.DataFrame] = []
    test_parts: list[pd.DataFrame] = []
    for _, series in frame.groupby("unique_id", sort=True):
        series = series.sort_values("ds")
        if len(series) < MIN_HISTORY_DAYS:
            raise ValueError(
                f"Each series needs at least {MIN_HISTORY_DAYS} daily observations "
                "to backtest with 28-day lags"
            )
        train_parts.append(series.iloc[:-HOLDOUT_DAYS])
        test_parts.append(series.iloc[-HOLDOUT_DAYS:])
    return pd.concat(train_parts, ignore_index=True), pd.concat(test_parts, ignore_index=True)


def evaluate(frame: pd.DataFrame) -> Evaluation:
    """Use a chronological 14-day holdout; no random or shuffled split is permitted."""
    clean = validate_long_format(frame)
    train, test = _chronological_holdout(clean)
    predictions: dict[str, list[float]] = {SEASONAL_NAIVE: [], AUTO_ETS: [], LIGHTGBM: []}
    actuals: list[float] = []
    for unique_id, test_series in test.groupby("unique_id", sort=True):
        history = train[train["unique_id"] == unique_id].sort_values("ds")
        heldout = test_series.sort_values("ds")
        horizon = len(heldout)
        future = heldout[["unique_id", "ds", "promo"]]
        predictions[SEASONAL_NAIVE].extend(_naive_prediction(history, horizon).tolist())
        predictions[AUTO_ETS].extend(_ets_prediction(history, horizon).tolist())
        predictions[LIGHTGBM].extend(_ml_prediction(history, future).tolist())
        actuals.extend(heldout["y"].to_numpy(dtype=float).tolist())

    actual = np.asarray(actuals, dtype=float)
    model_metrics: list[ModelMetrics] = []
    for model_name, values in predictions.items():
        predicted = np.maximum(0, np.asarray(values, dtype=float))
        score = _scores(actual, predicted)
        model_metrics.append(score.model_copy(update={"model": model_name}))

    baseline = next(metric for metric in model_metrics if metric.model == SEASONAL_NAIVE)
    eligible = [metric for metric in model_metrics if metric.model != SEASONAL_NAIVE and metric.mae < baseline.mae]
    promoted = min(eligible, key=lambda metric: metric.mae).model if eligible else SEASONAL_NAIVE
    promoted_predictions = np.maximum(0, np.asarray(predictions[promoted], dtype=float))
    residuals = np.abs(promoted_predictions - actual).tolist()
    return Evaluation(model_metrics, promoted, residuals)


@lru_cache(maxsize=1)
def seed_evaluation() -> Evaluation:
    seed_path = Path(os.getenv("FORECASTING_SEED_PATH") or Path(__file__).resolve().parents[3] / "infra" / "seed" / "forecasting_seed.csv")
    seed = pd.read_csv(seed_path, parse_dates=["ds"])
    return evaluate(seed)


def forecast(
    frame: pd.DataFrame,
    horizon: int,
    model_name: str | None = None,
    future_covariates: pd.DataFrame | None = None,
) -> list[ForecastPoint]:
    clean = validate_long_format(frame)
    if any(len(series) < MIN_HISTORY_DAYS for _, series in clean.groupby("unique_id")):
        raise ValueError(f"Each series needs at least {MIN_HISTORY_DAYS} daily observations to forecast")
    if future_covariates is not None and not future_covariates.empty:
        valid_ids = set(clean["unique_id"])
        if not set(future_covariates["unique_id"]).issubset(valid_ids):
            raise ValueError("Promo covariates reference an unknown unique_id")
        if future_covariates.duplicated(["unique_id", "ds"]).any():
            raise ValueError("Promo covariates must have one row per unique_id and date")
    selected_model = model_name or seed_evaluation().promoted_model
    evaluation = seed_evaluation()
    radius = float(np.quantile(evaluation.absolute_errors, 0.9)) if evaluation.absolute_errors else 1.0
    records: list[ForecastPoint] = []
    for unique_id, series in clean.groupby("unique_id", sort=True):
        unique_id_text = str(unique_id)
        series = series.sort_values("ds")
        future = _future_dates(series, horizon)
        if future_covariates is not None and not future_covariates.empty:
            provided = future_covariates[
                future_covariates["unique_id"] == unique_id_text
            ].copy()
            if not provided.empty:
                provided["ds"] = pd.to_datetime(provided["ds"]).dt.normalize()
                if not provided["ds"].isin(future["ds"]).all():
                    raise ValueError(
                        f"Promo covariates for '{unique_id_text}' must be within the forecast horizon"
                    )
                future = future.drop(columns="promo").merge(
                    provided[["unique_id", "ds", "promo"]],
                    on=["unique_id", "ds"],
                    how="left",
                )
                future["promo"] = future["promo"].fillna(False).astype(bool)
        if selected_model == AUTO_ETS:
            predicted = _ets_prediction(series, horizon)
        elif selected_model == LIGHTGBM:
            predicted = _ml_prediction(series, future)
        else:
            predicted = _naive_prediction(series, horizon)
        for day, yhat in zip(future["ds"], np.maximum(0, predicted), strict=True):
            records.append(
                ForecastPoint(
                    unique_id=unique_id_text,
                    ds=pd.Timestamp(day).date(),
                    yhat=float(yhat),
                    yhat_lo=max(0.0, float(yhat) - radius),
                    yhat_hi=float(yhat) + radius,
                )
            )
    return records


def public_metrics(evaluation: Evaluation | None = None) -> dict[str, Any]:
    result = evaluation or seed_evaluation()
    return {"models": result.metrics, "promotedModel": result.promoted_model}
