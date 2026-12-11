from __future__ import annotations

import math
from typing import Any, Protocol, cast
from urllib.parse import quote

import httpx

from app.schemas import Coordinate, MatrixResponse

LonLat = tuple[float, float]
CoordinateList = tuple[LonLat, ...]


class RoutingUnavailable(RuntimeError):
    """The configured OSRM endpoint is offline or cannot route the coordinates."""


class OSRMClient(Protocol):
    def table(self, coords: CoordinateList) -> MatrixResponse: ...

    def route(self, coords: CoordinateList) -> list[Coordinate]: ...


def _coordinates_path(coords: CoordinateList) -> str:
    return ";".join(f"{lon:.6f},{lat:.6f}" for lon, lat in coords)


class HttpOSRMClient:
    """Thin OSRM v1 boundary; this client only uses `/table` and `/route`."""

    def __init__(self, base_url: str, timeout_seconds: float = 3.0) -> None:
        self._base_url = base_url.rstrip("/")
        self._timeout_seconds = timeout_seconds

    def _get(self, service: str, coords: CoordinateList, params: dict[str, str]) -> dict[str, Any]:
        path = quote(_coordinates_path(coords), safe=";,.-")
        try:
            response = httpx.get(
                f"{self._base_url}/{service}/v1/driving/{path}",
                params=params,
                timeout=self._timeout_seconds,
            )
            response.raise_for_status()
            payload = response.json()
        except (httpx.HTTPError, ValueError) as error:
            raise RoutingUnavailable(f"OSRM {service} request failed: {error}") from error
        if not isinstance(payload, dict):
            raise RoutingUnavailable(f"OSRM {service} request returned an invalid response")
        response_payload = cast(dict[str, Any], payload)
        if response_payload.get("code") != "Ok":
            message = response_payload.get("message", "invalid OSRM response")
            raise RoutingUnavailable(f"OSRM {service} request failed: {message}")
        return response_payload

    def table(self, coords: CoordinateList) -> MatrixResponse:
        payload = self._get("table", coords, {"annotations": "duration,distance"})
        durations = payload.get("durations")
        distances = payload.get("distances")
        if not isinstance(durations, list) or not isinstance(distances, list):
            raise RoutingUnavailable("OSRM table response omitted duration or distance matrices")
        duration_rows = cast(list[list[float | None]], durations)
        distance_rows = cast(list[list[float | None]], distances)
        if any(value is None for row in duration_rows + distance_rows for value in row):
            raise RoutingUnavailable("OSRM table contains unreachable coordinate pairs")
        return MatrixResponse(
            durations=cast(list[list[float]], duration_rows),
            distances=cast(list[list[float]], distance_rows),
        )

    def route(self, coords: CoordinateList) -> list[Coordinate]:
        payload = self._get(
            "route", coords, {"overview": "full", "geometries": "geojson", "steps": "false"}
        )
        routes = payload.get("routes")
        if not isinstance(routes, list) or not routes:
            raise RoutingUnavailable("OSRM route response did not contain a route")
        first_route = cast(dict[str, Any], routes[0])
        geometry = first_route.get("geometry")
        geometry_object = cast(dict[str, Any], geometry) if isinstance(geometry, dict) else {}
        coordinates = geometry_object.get("coordinates")
        if not isinstance(coordinates, list):
            raise RoutingUnavailable("OSRM route response did not contain LineString coordinates")
        coordinate_points = cast(list[Any], coordinates)
        if len(coordinate_points) < 2:
            raise RoutingUnavailable("OSRM route response did not contain LineString coordinates")
        parsed: list[Coordinate] = []
        for raw_point in coordinate_points:
            if not isinstance(raw_point, list):
                raise RoutingUnavailable("OSRM route returned an invalid coordinate")
            point = cast(list[Any], raw_point)
            if len(point) != 2:
                raise RoutingUnavailable("OSRM route returned an invalid coordinate")
            parsed.append(Coordinate(root=(float(point[0]), float(point[1]))))
        return parsed


def _fallback_distance_meters(origin: LonLat, destination: LonLat) -> float:
    """Deterministic great-circle approximation scaled to resemble short road trips."""
    lon1, lat1 = map(math.radians, origin)
    lon2, lat2 = map(math.radians, destination)
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    haversine = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 6_371_000 * 2 * math.asin(math.sqrt(haversine)) * 1.2


class FixtureOSRMClient:
    """Network-free deterministic substitute used by unit tests and offline local runs."""

    def __init__(self) -> None:
        self.table_calls = 0
        self.route_calls = 0

    def table(self, coords: CoordinateList) -> MatrixResponse:
        self.table_calls += 1
        distances = [
            [_fallback_distance_meters(origin, destination) for destination in coords]
            for origin in coords
        ]
        durations = [[distance / 10 for distance in row] for row in distances]
        return MatrixResponse(durations=durations, distances=distances)

    def route(self, coords: CoordinateList) -> list[Coordinate]:
        self.route_calls += 1
        return [Coordinate(root=point) for point in coords]


class FallbackOSRMClient:
    def __init__(self, primary: OSRMClient, fallback: OSRMClient) -> None:
        self._primary = primary
        self._fallback = fallback

    def table(self, coords: CoordinateList) -> MatrixResponse:
        try:
            return self._primary.table(coords)
        except RoutingUnavailable:
            return self._fallback.table(coords)

    def route(self, coords: CoordinateList) -> list[Coordinate]:
        try:
            return self._primary.route(coords)
        except RoutingUnavailable:
            return self._fallback.route(coords)
