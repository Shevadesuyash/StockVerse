from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class HealthResponse(StrictModel):
    status: Literal["ok"]


class SeriesPoint(StrictModel):
    unique_id: str = Field(min_length=1)
    ds: date
    y: float = Field(ge=0)
    promo: bool = False


class PromoCovariate(StrictModel):
    unique_id: str = Field(min_length=1)
    ds: date
    promo: bool


def _empty_promo_covariates() -> list[PromoCovariate]:
    return []


class ForecastCovariates(StrictModel):
    promo: list[PromoCovariate] = Field(default_factory=_empty_promo_covariates)


class ForecastRequest(StrictModel):
    series: list[SeriesPoint] = Field(min_length=1)
    horizon: int = Field(ge=1, le=90)
    covariates: ForecastCovariates | None = None
    fill_gaps: bool = False


class ForecastPoint(StrictModel):
    unique_id: str
    ds: date
    yhat: float
    yhat_lo: float
    yhat_hi: float


class ForecastResponse(StrictModel):
    model: str
    forecasts: list[ForecastPoint]


class ModelMetrics(StrictModel):
    model: str
    mae: float = Field(ge=0)
    rmse: float = Field(ge=0)
    smape: float = Field(ge=0)


class MetricsResponse(StrictModel):
    models: list[ModelMetrics]
    promotedModel: str
