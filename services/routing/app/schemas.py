from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, RootModel, model_validator

Longitude = Annotated[float, Field(ge=-180, le=180)]
Latitude = Annotated[float, Field(ge=-90, le=90)]
NonNegative = Annotated[float, Field(ge=0)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Coordinate(RootModel[tuple[Longitude, Latitude]]):
    """A WGS84 `[longitude, latitude]` pair suitable for OSRM and MapLibre."""


class HealthResponse(StrictModel):
    status: Literal["ok"]


class MatrixRequest(StrictModel):
    coords: list[Coordinate] = Field(min_length=2, max_length=100)


class MatrixResponse(StrictModel):
    durations: list[list[NonNegative]]
    distances: list[list[NonNegative]]


class TimeWindow(StrictModel):
    """Service-day minutes since midnight; start must be strictly before end."""

    start: float = Field(ge=0, le=1440)
    end: float = Field(ge=0, le=1440)

    @model_validator(mode="after")
    def validate_order(self) -> TimeWindow:
        if self.start >= self.end:
            raise ValueError("time window start must be earlier than end")
        return self


class Vehicle(StrictModel):
    id: str = Field(min_length=1)
    capacity: int = Field(ge=1)
    shift: TimeWindow


class Job(StrictModel):
    id: str = Field(min_length=1)
    loc: Coordinate
    demand: int = Field(ge=1)
    window: TimeWindow | None = None


class PlanRequest(StrictModel):
    depot: Coordinate
    vehicles: list[Vehicle] = Field(min_length=1, max_length=50)
    jobs: list[Job] = Field(min_length=1, max_length=99)
    maxRuntimeMs: int = Field(default=250, ge=1, le=500)


class Stop(StrictModel):
    jobId: str
    loc: Coordinate


class LineString(StrictModel):
    type: Literal["LineString"]
    coordinates: list[Coordinate] = Field(min_length=2)


class VehicleRoute(StrictModel):
    vehicleId: str
    stops: list[Stop]
    geometry: LineString
    etaPerStop: list[NonNegative]
    totalKm: NonNegative


class PlanResponse(StrictModel):
    routes: list[VehicleRoute]
