from __future__ import annotations

import os

from fastapi import FastAPI, HTTPException

from app.osrm import (
    FallbackOSRMClient,
    FixtureOSRMClient,
    HttpOSRMClient,
    OSRMClient,
    RoutingUnavailable,
)
from app.schemas import (
    HealthResponse,
    MatrixRequest,
    MatrixResponse,
    PlanRequest,
    PlanResponse,
)
from app.service import InfeasiblePlan, RoutingService
from app.solver import Solver


def create_app(osrm_client: OSRMClient | None = None, solver: Solver | None = None) -> FastAPI:
    app = FastAPI(title="StockVerse Routing", version="0.2.0")
    client = osrm_client or _configured_osrm_client()
    service = RoutingService(client, solver)
    app.state.routing_service = service

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(status="ok")

    @app.post("/v1/matrix", response_model=MatrixResponse)
    def create_matrix(request: MatrixRequest) -> MatrixResponse:
        try:
            return service.matrix(request)
        except RoutingUnavailable as error:
            raise HTTPException(status_code=503, detail=str(error)) from error

    @app.post(
        "/v1/plan",
        response_model=PlanResponse,
        responses={
            422: {"description": "Jobs cannot be routed within capacities, shifts, or time windows"},
            503: {"description": "Road routing data is unavailable"},
            504: {"description": "Solver did not find a feasible plan before maxRuntimeMs"},
        },
    )
    def create_plan(request: PlanRequest) -> PlanResponse:
        try:
            return service.plan(request)
        except InfeasiblePlan as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        except TimeoutError as error:
            raise HTTPException(status_code=504, detail=str(error)) from error
        except RoutingUnavailable as error:
            raise HTTPException(status_code=503, detail=str(error)) from error

    return app


def _configured_osrm_client() -> OSRMClient:
    base_url = os.getenv("ROUTING_OSRM_URL", "").strip()
    fallback = FixtureOSRMClient()
    if not base_url:
        return fallback
    primary = HttpOSRMClient(base_url)
    allow_fallback = os.getenv("ROUTING_OSRM_FALLBACK", "true").lower() in {"1", "true", "yes"}
    return FallbackOSRMClient(primary, fallback) if allow_fallback else primary


app = create_app()
