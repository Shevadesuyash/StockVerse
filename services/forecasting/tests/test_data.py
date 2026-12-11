from datetime import date, timedelta

import pandas as pd
import pytest

from app.data import adapt_retail_frame, validate_long_format


def make_series(days: int = 3) -> pd.DataFrame:
    start = date(2025, 1, 1)
    return pd.DataFrame(
        {
            "unique_id": ["store-a::sku-a"] * days,
            "ds": [start + timedelta(days=index) for index in range(days)],
            "y": [10.0 + index for index in range(days)],
            "promo": [False] * days,
        }
    )


def test_long_format_schema_is_normalized() -> None:
    result = validate_long_format(make_series().drop(columns="promo"))
    assert list(result.columns) == ["unique_id", "ds", "y", "promo"]
    assert result["promo"].eq(False).all()


def test_rejects_missing_required_columns() -> None:
    with pytest.raises(ValueError, match="unique_id"):
        validate_long_format(pd.DataFrame({"ds": ["2025-01-01"], "y": [1]}))


def test_rejects_gaps_unless_fill_is_explicit() -> None:
    gapped = make_series().drop(index=1)
    with pytest.raises(ValueError, match="missing daily timestamp.*fill_gaps=true"):
        validate_long_format(gapped)

    filled = validate_long_format(gapped, fill_gaps=True)
    assert len(filled) == 3
    assert filled.loc[1, "y"] == pytest.approx(11.0)


def test_adapts_store_sku_retail_columns() -> None:
    source = pd.DataFrame(
        {
            "store_id": ["store-a", "store-a"],
            "sku": ["sku-a", "sku-a"],
            "date": ["2025-01-01", "2025-01-02"],
            "sales": [4, 5],
            "promo": [False, True],
        }
    )
    adapted = adapt_retail_frame(source)
    assert adapted["unique_id"].unique().tolist() == ["store-a::sku-a"]
    assert adapted["y"].tolist() == [4, 5]


def test_adapts_rossmann_style_columns_case_insensitively() -> None:
    source = pd.DataFrame(
        {
            "Store": [3, 3],
            "Date": ["2025-01-01", "2025-01-02"],
            "Sales": [80, 90],
            "Promo": [0, 1],
        }
    )
    adapted = adapt_retail_frame(source)
    assert adapted["unique_id"].unique().tolist() == ["store-3"]
    assert adapted["promo"].tolist() == [False, True]
