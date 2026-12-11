from pathlib import Path
from typing import Any

import yaml

from app.main import app

ROOT = Path(__file__).resolve().parents[3]
CONTRACT = ROOT / "packages/contracts/routing.openapi.yaml"


def semantic(value: Any) -> Any:
    if isinstance(value, dict):
        result = {
            key: semantic(item)
            for key, item in value.items()
            if key not in {"title", "description", "examples"}
        }
        # Pydantic emits maxItems=2 for tuple coordinates. That constraint
        # already makes `items: false` redundant when both tuple entries are
        # described, so normalize this equivalent OpenAPI 3.1 representation.
        if (
            result.get("items") is False
            and result.get("maxItems") == len(result.get("prefixItems", []))
        ):
            result.pop("items")
        return result
    if isinstance(value, list):
        return [semantic(item) for item in value]
    return value


def response_ref(document: dict[str, Any], path: str, method: str) -> str:
    return (
        document["paths"][path][method]["responses"]["200"]["content"]["application/json"]
        ["schema"]["$ref"].rsplit("/", 1)[-1]
    )


def test_routes_and_pydantic_schemas_match_openapi_contract() -> None:
    contract = yaml.safe_load(CONTRACT.read_text(encoding="utf-8"))
    runtime = app.openapi()
    contract_routes = {
        (path, method)
        for path, item in contract["paths"].items()
        for method in item
        if method in {"get", "post"}
    }
    runtime_routes = {
        (path, method)
        for path, item in runtime["paths"].items()
        for method in item
        if method in {"get", "post"}
    }
    assert runtime_routes == contract_routes
    for path, method in contract_routes:
        assert set(contract["paths"][path][method]["responses"]) == set(
            runtime["paths"][path][method]["responses"]
        )

    contract_schemas = contract["components"]["schemas"]
    runtime_schemas = runtime["components"]["schemas"]
    for name, schema in contract_schemas.items():
        assert name in runtime_schemas
        assert semantic(runtime_schemas[name]) == semantic(schema), name

    assert response_ref(contract, "/health", "get") == response_ref(runtime, "/health", "get")
    for path in ("/v1/matrix", "/v1/plan"):
        operation = contract["paths"][path]["post"]
        runtime_operation = runtime["paths"][path]["post"]
        assert (
            operation["requestBody"]["content"]["application/json"]["schema"]["$ref"]
            == runtime_operation["requestBody"]["content"]["application/json"]["schema"]["$ref"]
        )
        assert response_ref(contract, path, "post") == response_ref(runtime, path, "post")
