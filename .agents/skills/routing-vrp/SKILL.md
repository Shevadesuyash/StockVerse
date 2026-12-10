---
name: routing-vrp
description: Build the routing service using OSRM for OD matrices and PyVRP for vehicle routing.
---
- OSRM runs in Docker with MLD on a small OSM extract; wrapper calls /table and /route.
- OSRM /trip is not a multi-vehicle solver; do not use it as one.
- PyVRP handles capacity, shift and time windows; set a max runtime per request.
- Return per-stop ETAs, total distance, and route geometry for the map.
- Golden-file tests on a tiny fixed problem; test infeasible input returns a clear error.
- Cache matrices by coordinate hash.
