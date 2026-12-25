from pathlib import Path

import pandas as pd
from fastapi.testclient import TestClient

from app.main import app

ROOT = Path(__file__).resolve().parents[3]
client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_batch_forecast_endpoint() -> None:
    seed = pd.read_csv(ROOT / "infra/seed/forecasting_seed.csv", parse_dates=["ds"])
    series = seed[seed["unique_id"] == "store-north::sku-rice"]
    payload = {
        "series": [
            {**row, "ds": row["ds"].date().isoformat()}
            for row in series.to_dict(orient="records")
        ],
        "horizon": 3,
    }
    response = client.post("/v1/forecast", json=payload)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["model"]
    assert len(body["forecasts"]) == 3
    assert set(body["forecasts"][0]) == {"unique_id", "ds", "yhat", "yhat_lo", "yhat_hi"}


def test_store_sku_forecast_endpoint() -> None:
    response = client.get("/v1/forecast/store-north/sku-rice")
    assert response.status_code == 200, response.text
    assert len(response.json()["forecasts"]) == 14


def test_inventory_sku_alias_forecast_endpoint() -> None:
    for store in ("store-north", "store-central"):
        response = client.get(f"/v1/forecast/{store}/SKU-001")
        assert response.status_code == 200, response.text
        canonical = client.get(f"/v1/forecast/{store}/sku-rice")
        assert response.json() == canonical.json()
        assert len(response.json()["forecasts"]) == 14


def test_batch_forecast_requires_explicit_gap_filling() -> None:
    seed = pd.read_csv(ROOT / "infra/seed/forecasting_seed.csv", parse_dates=["ds"])
    series = seed[seed["unique_id"] == "store-north::sku-rice"].iloc[0:60].drop(index=10)
    points = [
        {**row, "ds": row["ds"].date().isoformat()}
        for row in series.to_dict(orient="records")
    ]
    rejected = client.post("/v1/forecast", json={"series": points, "horizon": 2})
    assert rejected.status_code == 422
    assert "fill_gaps=true" in rejected.json()["detail"]

    accepted = client.post(
        "/v1/forecast",
        json={"series": points, "horizon": 2, "fill_gaps": True},
    )
    assert accepted.status_code == 200, accepted.text


def test_metrics_endpoint() -> None:
    response = client.get("/v1/metrics")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["promotedModel"]
    assert {"mae", "rmse", "smape"}.issubset(body["models"][0])
