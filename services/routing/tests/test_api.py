import json
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from app.main import create_app
from app.osrm import FixtureOSRMClient

ROOT = Path(__file__).resolve().parents[3]
SEED = ROOT / "infra/seed/routing_fixture.json"
GOLDEN = ROOT / "infra/seed/routing_golden.json"


def fixture_request() -> dict[str, Any]:
    return json.loads(SEED.read_text(encoding="utf-8"))["request"]


def test_health_endpoint() -> None:
    response = TestClient(create_app(FixtureOSRMClient())).get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_matrix_returns_osrm_shaped_matrices_and_uses_coordinate_hash_cache() -> None:
    client = FixtureOSRMClient()
    test_client = TestClient(create_app(client))
    payload = {"coords": [[-122.42, 37.77], [-122.41, 37.77]]}

    first = test_client.post("/v1/matrix", json=payload)
    second = test_client.post("/v1/matrix", json=payload)

    assert first.status_code == second.status_code == 200
    assert first.json() == second.json()
    assert len(first.json()["durations"]) == 2
    assert len(first.json()["distances"]) == 2
    assert client.table_calls == 1


def test_tiny_fixed_problem_matches_golden_file() -> None:
    expected = json.loads(GOLDEN.read_text(encoding="utf-8"))["response"]
    response = TestClient(create_app(FixtureOSRMClient())).post("/v1/plan", json=fixture_request())
    assert response.status_code == 200, response.text
    assert response.json() == expected


def test_capacity_and_time_windows_are_enforced() -> None:
    request = fixture_request()
    request["vehicles"] = [
        {"id": "van-a", "capacity": 3, "shift": {"start": 480, "end": 600}},
        {"id": "van-b", "capacity": 3, "shift": {"start": 480, "end": 600}},
    ]
    request["jobs"] = [
        {"id": "job-a", "loc": [-122.419, 37.77], "demand": 2, "window": {"start": 490, "end": 550}},
        {"id": "job-b", "loc": [-122.411, 37.77], "demand": 2, "window": {"start": 510, "end": 570}},
    ]
    response = TestClient(create_app(FixtureOSRMClient())).post("/v1/plan", json=request)

    assert response.status_code == 200, response.text
    body = response.json()
    assert len(body["routes"]) == 2
    job_by_id = {job["id"]: job for job in request["jobs"]}
    for route in body["routes"]:
        assert len(route["stops"]) == len(route["etaPerStop"])
        for stop, eta in zip(route["stops"], route["etaPerStop"], strict=True):
            window = job_by_id[stop["jobId"]]["window"]
            assert window["start"] <= eta <= window["end"]
            assert request["vehicles"][0]["shift"]["start"] <= eta <= 600
            route_demand = sum(job_by_id[item["jobId"]]["demand"] for item in route["stops"])
            vehicle = next(v for v in request["vehicles"] if v["id"] == route["vehicleId"])
            assert route_demand <= vehicle["capacity"]


def test_infeasible_capacity_and_time_window_return_422() -> None:
    client = TestClient(create_app(FixtureOSRMClient()))
    too_heavy = fixture_request()
    too_heavy["vehicles"][0]["capacity"] = 1
    assert client.post("/v1/plan", json=too_heavy).status_code == 422

    impossible_window = fixture_request()
    impossible_window["jobs"][0]["loc"] = [-122.1, 37.77]
    impossible_window["jobs"][0]["window"] = {"start": 480, "end": 481}
    rejected = client.post("/v1/plan", json=impossible_window)
    assert rejected.status_code == 422
    assert "time window" in rejected.json()["detail"]


class TimeoutSolver:
    def solve(self, request: Any, durations: Any, distances: Any) -> Any:
        raise TimeoutError("test solver timeout")


def test_solver_timeout_maps_to_504() -> None:
    response = TestClient(create_app(FixtureOSRMClient(), TimeoutSolver())).post(
        "/v1/plan", json=fixture_request()
    )
    assert response.status_code == 504
    assert response.json()["detail"] == "test solver timeout"
