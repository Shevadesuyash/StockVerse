from __future__ import annotations

import os
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException, Query

from app.data import validate_long_format
from app.engine import forecast, public_metrics, seed_evaluation
from app.schemas import (
    ForecastRequest,
    ForecastResponse,
    HealthResponse,
    MetricsResponse,
)

app = FastAPI(title="StockVerse Forecasting", version="0.2.0")
SEED_SKU_ALIASES = {"SKU-001": "sku-rice", "SKU-002": "sku-milk"}
SEED_PATH = Path(os.getenv("FORECASTING_SEED_PATH") or Path(__file__).resolve().parents[3] / "infra" / "seed" / "forecasting_seed.csv")


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@app.post("/v1/forecast", response_model=ForecastResponse)
def create_forecast(request: ForecastRequest) -> ForecastResponse:
    frame = pd.DataFrame([point.model_dump() for point in request.series])
    promo_covariates = (
        pd.DataFrame([point.model_dump() for point in request.covariates.promo])
        if request.covariates is not None
        else None
    )
    try:
        clean = validate_long_format(frame, fill_gaps=request.fill_gaps)
        points = forecast(clean, request.horizon, future_covariates=promo_covariates)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return ForecastResponse(model=seed_evaluation().promoted_model, forecasts=points)


@app.get(
    "/v1/forecast/{storeId}/{sku}",
    response_model=ForecastResponse,
    responses={404: {"description": "Store or SKU series was not found"}},
)
def get_store_sku_forecast(
    storeId: str,
    sku: str,
    horizon: int = Query(default=14, ge=1, le=90),
) -> ForecastResponse:
    unique_id = f"{storeId}::{sku}"
    seed = pd.read_csv(SEED_PATH, parse_dates=["ds"])
    series = seed[seed["unique_id"] == unique_id]
    if series.empty and sku in SEED_SKU_ALIASES:
        series = seed[seed["unique_id"] == f"{storeId}::{SEED_SKU_ALIASES[sku]}"]
    if series.empty:
        raise HTTPException(status_code=404, detail="Store/SKU series not found")
    points = forecast(series, horizon)
    return ForecastResponse(model=seed_evaluation().promoted_model, forecasts=points)


@app.get("/v1/metrics", response_model=MetricsResponse)
def get_metrics() -> MetricsResponse:
    return MetricsResponse(**public_metrics())
