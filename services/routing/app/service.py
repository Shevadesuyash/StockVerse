from __future__ import annotations

from app.matrix_cache import MatrixCache
from app.osrm import CoordinateList, OSRMClient
from app.schemas import (
    Coordinate,
    LineString,
    MatrixRequest,
    MatrixResponse,
    PlanRequest,
    PlanResponse,
    Stop,
    VehicleRoute,
)
from app.solver import PlannedRoute, PyVRPSolver, Solver


class InfeasiblePlan(ValueError):
    pass


class RoutingService:
    def __init__(self, osrm_client: OSRMClient, solver: Solver | None = None) -> None:
        self._osrm = osrm_client
        self._solver = solver or PyVRPSolver()
        self.matrix_cache = MatrixCache()

    @staticmethod
    def _coordinate_tuple(coordinate: Coordinate) -> tuple[float, float]:
        return coordinate.root

    def matrix(self, request: MatrixRequest) -> MatrixResponse:
        coords: CoordinateList = tuple(self._coordinate_tuple(item) for item in request.coords)
        return self._get_matrix(coords)

    def _get_matrix(self, coords: CoordinateList) -> MatrixResponse:
        matrix = self.matrix_cache.get(coords)
        if matrix is not None:
            return matrix
        matrix = self._osrm.table(coords)
        self.matrix_cache.put(coords, matrix)
        return matrix

    @staticmethod
    def _validate_unique_ids(request: PlanRequest) -> None:
        vehicle_ids = [vehicle.id for vehicle in request.vehicles]
        job_ids = [job.id for job in request.jobs]
        if len(vehicle_ids) != len(set(vehicle_ids)):
            raise InfeasiblePlan("vehicle ids must be unique")
        if len(job_ids) != len(set(job_ids)):
            raise InfeasiblePlan("job ids must be unique")

    @staticmethod
    def _validate_total_capacity(request: PlanRequest) -> None:
        max_capacity = max(vehicle.capacity for vehicle in request.vehicles)
        if any(job.demand > max_capacity for job in request.jobs):
            raise InfeasiblePlan("a job demand exceeds every vehicle capacity")
        total_demand = sum(job.demand for job in request.jobs)
        total_capacity = sum(vehicle.capacity for vehicle in request.vehicles)
        if total_demand > total_capacity:
            raise InfeasiblePlan("total job demand exceeds the fleet's combined capacity")

    @staticmethod
    def _validate_time_windows(
        request: PlanRequest,
        matrix: MatrixResponse,
    ) -> None:
        for job_index, job in enumerate(request.jobs, start=1):
            window_start = round(job.window.start * 60) if job.window else 0
            window_end = round(job.window.end * 60) if job.window else max(
                round(vehicle.shift.end * 60) for vehicle in request.vehicles
            )
            possible = False
            for vehicle in request.vehicles:
                shift_start = round(vehicle.shift.start * 60)
                shift_end = round(vehicle.shift.end * 60)
                earliest_service = max(shift_start + round(matrix.durations[0][job_index]), window_start)
                earliest_return = earliest_service + round(matrix.durations[job_index][0])
                if earliest_service <= window_end and earliest_return <= shift_end:
                    possible = True
                    break
            if not possible:
                raise InfeasiblePlan(f"job '{job.id}' cannot be served within its time window and vehicle shifts")

    def plan(self, request: PlanRequest) -> PlanResponse:
        self._validate_unique_ids(request)
        self._validate_total_capacity(request)
        all_coords: CoordinateList = (
            self._coordinate_tuple(request.depot),
            *(self._coordinate_tuple(job.loc) for job in request.jobs),
        )
        matrix = self._get_matrix(all_coords)
        self._validate_time_windows(request, matrix)
        try:
            solved_routes = self._solver.solve(request, matrix.durations, matrix.distances)
        except TimeoutError as error:
            raise TimeoutError(str(error)) from error
        except ValueError as error:
            raise InfeasiblePlan(str(error)) from error

        routes = [self._render_route(route, request) for route in solved_routes]
        included_job_ids = {stop.jobId for route in routes for stop in route.stops}
        if included_job_ids != {job.id for job in request.jobs}:
            raise InfeasiblePlan("solver did not assign every requested job")
        return PlanResponse(routes=routes)

    def _render_route(
        self,
        planned: PlannedRoute,
        request: PlanRequest,
    ) -> VehicleRoute:
        vehicle = request.vehicles[planned.vehicle_index]
        jobs = [request.jobs[index] for index in planned.job_indices]
        route_coords: CoordinateList = (
            self._coordinate_tuple(request.depot),
            *(self._coordinate_tuple(job.loc) for job in jobs),
            self._coordinate_tuple(request.depot),
        )
        geometry = self._osrm.route(route_coords)
        stops = [Stop(jobId=job.id, loc=job.loc) for job in jobs]
        # ETA values are service-start minutes since midnight; matrix travel is seconds.
        return VehicleRoute(
            vehicleId=vehicle.id,
            stops=stops,
            geometry=LineString(type="LineString", coordinates=geometry),
            etaPerStop=planned.eta_minutes,
            totalKm=planned.distance_meters / 1000,
        )
