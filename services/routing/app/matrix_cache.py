from __future__ import annotations

import hashlib
import json
from threading import RLock

from app.osrm import CoordinateList
from app.schemas import MatrixResponse


def coordinate_hash(coords: CoordinateList) -> str:
    payload = json.dumps(coords, separators=(",", ":"), allow_nan=False).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


class MatrixCache:
    def __init__(self, max_entries: int = 256) -> None:
        self._max_entries = max_entries
        self._values: dict[str, MatrixResponse] = {}
        self._lock = RLock()
        self.hits = 0
        self.misses = 0

    def get(self, coords: CoordinateList) -> MatrixResponse | None:
        key = coordinate_hash(coords)
        with self._lock:
            value = self._values.get(key)
            if value is None:
                self.misses += 1
                return None
            self.hits += 1
            return value.model_copy(deep=True)

    def put(self, coords: CoordinateList, matrix: MatrixResponse) -> None:
        key = coordinate_hash(coords)
        with self._lock:
            if len(self._values) >= self._max_entries and key not in self._values:
                self._values.pop(next(iter(self._values)))
            self._values[key] = matrix.model_copy(deep=True)
