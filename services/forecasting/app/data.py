from __future__ import annotations

import math
from datetime import date, datetime

import pandas as pd

REQUIRED_COLUMNS = {"unique_id", "ds", "y"}


def adapt_retail_frame(frame: pd.DataFrame) -> pd.DataFrame:
    """Normalize Rossmann/M5-style columns to unique_id, ds, y, and optional promo."""
    result = frame.rename(columns={column: column.strip().lower() for column in frame.columns}).copy()
    result = result.rename(columns={"date": "ds", "sales": "y"})
    columns = set(result.columns)
    if REQUIRED_COLUMNS.issubset(columns):
        pass
    elif {"store_id", "sku", "ds", "y"}.issubset(columns):
        result["unique_id"] = (
            result["store_id"].astype(str) + "::" + result["sku"].astype(str)
        )
    elif {"store", "ds", "y"}.issubset(columns):
        result["unique_id"] = "store-" + result["store"].astype(str)
    elif {"id", "ds", "y"}.issubset(columns):
        result = result.rename(columns={"id": "unique_id"})
    else:
        missing = sorted(REQUIRED_COLUMNS - columns)
        raise ValueError(
            "Expected long-format columns unique_id, ds, y (or store_id/sku/date/sales); "
            f"missing: {', '.join(missing)}"
        )
    if "promo" not in result.columns:
        result["promo"] = False
    return validate_long_format(result)


def _as_promo(value: object) -> bool:
    if value is None or value is pd.NA or value is pd.NaT:
        return False
    if isinstance(value, float) and math.isnan(value):
        return False
    if isinstance(value, (date, datetime, pd.Timestamp)):
        raise TypeError(f"Invalid promo flag: {value}")
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in {"true", "1", "yes"}:
            return True
        if normalized in {"false", "0", "no", ""}:
            return False
        raise ValueError(f"Invalid promo flag: {value}")
    if value in (0, 1, False, True):
        return bool(value)
    raise ValueError(f"Invalid promo flag: {value}")


def validate_long_format(frame: pd.DataFrame, fill_gaps: bool = False) -> pd.DataFrame:
    """Validate complete daily series; interpolate only when explicitly requested."""
    missing_columns = sorted(REQUIRED_COLUMNS - set(frame.columns))
    if missing_columns:
        raise ValueError(f"Missing required long-format columns: {', '.join(missing_columns)}")
    result = frame.copy()
    result["unique_id"] = result["unique_id"].astype(str)
    result["ds"] = pd.to_datetime(result["ds"], errors="coerce").dt.normalize()
    result["y"] = pd.to_numeric(result["y"], errors="coerce")
    if result["unique_id"].str.len().eq(0).any():
        raise ValueError("unique_id values must not be empty")
    if result["ds"].isna().any():
        raise ValueError("ds must contain valid daily dates")
    if result["y"].isna().any() or not result["y"].map(lambda value: math.isfinite(float(value))).all():
        raise ValueError("y must contain finite numeric demand values")
    if (result["y"] < 0).any():
        raise ValueError("y must be non-negative")
    if result.duplicated(["unique_id", "ds"]).any():
        raise ValueError("Each unique_id must have exactly one observation per date")
    if "promo" not in result.columns:
        result["promo"] = False
    result["promo"] = result["promo"].map(_as_promo)

    normalized: list[pd.DataFrame] = []
    for unique_id, group in result.groupby("unique_id", sort=True):
        group = group.sort_values("ds").set_index("ds")
        expected = pd.date_range(group.index.min(), group.index.max(), freq="D")
        missing_dates = expected.difference(pd.DatetimeIndex(group.index))
        if len(missing_dates) and not fill_gaps:
            first_missing = missing_dates[0].date().isoformat()
            raise ValueError(
                f"Series '{unique_id}' has {len(missing_dates)} missing daily timestamp(s); "
                f"first missing date: {first_missing}. Pass fill_gaps=true to interpolate."
            )
        if len(missing_dates):
            group = group.reindex(expected)
            group["unique_id"] = unique_id
            group["promo"] = group["promo"].astype("boolean").fillna(False).astype(bool)
            group["y"] = group["y"].interpolate(method="linear", limit_direction="both")
        group.index.name = "ds"
        normalized.append(group.reset_index())

    combined = pd.concat(normalized, ignore_index=True)
    # Keep a stable, minimal adapter shape for model libraries.
    columns = ["unique_id", "ds", "y", "promo"]
    return combined.loc[:, columns].sort_values(["unique_id", "ds"]).reset_index(drop=True)
