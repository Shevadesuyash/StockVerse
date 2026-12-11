from __future__ import annotations

from dataclasses import dataclass
from importlib import import_module
from typing import Protocol

import pyvrp

from app.schemas import PlanRequest


@dataclass(frozen=True)
class PlannedRoute:
    vehicle_index: int
    job_indices: list[int]
    eta_minutes: list[float]
    distance_meters: int


class Solver(Protocol):
    def solve(self, request: PlanRequest, durations: list[list[float]], distances: list[list[float]]) -> list[PlannedRoute]: ...


class PyVRPSolver:
    def solve(
        self,
        request: PlanRequest,
        durations: list[list[float]],
        distances: list[list[float]],
    ) -> list[PlannedRoute]:
        expected_size = len(request.jobs) + 1
        if len(durations) != expected_size or len(distances) != expected_size:
            raise ValueError("OSRM matrix dimensions do not match the depot and jobs")

        model = pyvrp.Model()
        depot_lon, depot_lat = request.depot.root
        depot_location = model.add_location(x=depot_lon, y=depot_lat)
        depot = model.add_depot(location=depot_location)
        locations = [depot_location]
        for job in request.jobs:
            lon, lat = job.loc.root
            locations.append(model.add_location(x=lon, y=lat))
            window = job.window
            model.add_client(
                location=locations[-1],
                delivery=job.demand,
                tw_early=round(window.start * 60) if window else 0,
                tw_late=round(window.end * 60) if window else round(max(v.shift.end for v in request.vehicles) * 60),
                name=job.id,
            )

        for vehicle in request.vehicles:
            start = round(vehicle.shift.start * 60)
            end = round(vehicle.shift.end * 60)
            model.add_vehicle_type(
                num_available=1,
                capacity=vehicle.capacity,
                start_depot=depot,
                end_depot=depot,
                tw_early=start,
                tw_late=end,
                shift_duration=end - start,
                name=vehicle.id,
            )

        for from_index, from_location in enumerate(locations):
            for to_index, to_location in enumerate(locations):
                model.add_edge(
                    from_location,
                    to_location,
                    distance=max(0, round(distances[from_index][to_index])),
                    duration=max(0, round(durations[from_index][to_index])),
                )

        runtime_seconds = request.maxRuntimeMs / 1000
        # PyVRP ships its public stop-criteria from a runtime extension without
        # py.typed metadata, so load that documented API dynamically for Pyright.
        stop_module = import_module("pyvrp.stop")
        max_runtime = stop_module.MaxRuntime
        result = model.solve(
            stop=max_runtime(runtime_seconds),
            seed=0,
            collect_stats=False,
            display=False,
        )
        if not result.best.is_feasible():
            if result.runtime >= runtime_seconds * 0.9:
                raise TimeoutError("PyVRP reached maxRuntimeMs before finding a feasible plan")
            raise ValueError("PyVRP found no feasible plan for the requested constraints")

        planned_routes: list[PlannedRoute] = []
        for route in result.best.routes():
            job_indices: list[int] = []
            eta_minutes: list[float] = []
            for activity in route.schedule():
                if activity.is_client():
                    job_indices.append(activity.idx)
                    eta_minutes.append(activity.start_time / 60)
            planned_routes.append(
                PlannedRoute(
                    vehicle_index=route.vehicle_type(),
                    job_indices=job_indices,
                    eta_minutes=eta_minutes,
                    distance_meters=route.distance(),
                )
            )
        return planned_routes
