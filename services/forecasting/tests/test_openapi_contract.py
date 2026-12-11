from pathlib import Path
from typing import Any

import yaml

from app.main import app

ROOT = Path(__file__).resolve().parents[3]
CONTRACT_PATH = ROOT / "packages/contracts/forecasting.openapi.yaml"


def _json_schema_ref(document: dict[str, Any], path: str, method: str, status: str) -> str:
    response = document["paths"][path][method]["responses"][status]
    return response["content"]["application/json"]["schema"]["$ref"].rsplit("/", 1)[-1]


def _semantic_schema(schema: Any) -> Any:
    if isinstance(schema, dict):
        return {
            key: _semantic_schema(value)
            for key, value in schema.items()
            if key not in {"title", "description", "examples"}
        }
    if isinstance(schema, list):
        return [_semantic_schema(value) for value in schema]
    return schema


def test_implemented_routes_and_pydantic_schemas_match_openapi_contract() -> None:
    contract = yaml.safe_load(CONTRACT_PATH.read_text(encoding="utf-8"))
    runtime = app.openapi()
    contract_paths = {
        (path, method)
        for path, path_item in contract["paths"].items()
        for method in path_item
        if method in {"get", "post"}
    }
    runtime_paths = {
        (path, method)
        for path, path_item in runtime["paths"].items()
        for method in path_item
        if method in {"get", "post"}
    }
    assert runtime_paths == contract_paths
    for path, method in contract_paths:
        contract_operation = contract["paths"][path][method]
        runtime_operation = runtime["paths"][path][method]
        assert set(contract_operation["responses"]) == set(runtime_operation["responses"])
        contract_parameters = contract_operation.get("parameters", [])
        runtime_parameters = runtime_operation.get("parameters", [])
        assert _semantic_schema(contract_parameters) == _semantic_schema(runtime_parameters)

    schemas = contract["components"]["schemas"]
    runtime_schemas = runtime["components"]["schemas"]
    for name, contract_schema in schemas.items():
        assert name in runtime_schemas
        assert _semantic_schema(runtime_schemas[name]) == _semantic_schema(contract_schema), name

    assert _json_schema_ref(contract, "/health", "get", "200") == _json_schema_ref(
        runtime, "/health", "get", "200"
    )
    assert (
        contract["paths"]["/v1/forecast"]["post"]["requestBody"]["content"]
        ["application/json"]["schema"]["$ref"]
        == runtime["paths"]["/v1/forecast"]["post"]["requestBody"]["content"]
        ["application/json"]["schema"]["$ref"]
    )
    for path in ("/v1/forecast", "/v1/forecast/{storeId}/{sku}", "/v1/metrics"):
        method = "post" if path == "/v1/forecast" else "get"
        assert _json_schema_ref(contract, path, method, "200") == _json_schema_ref(
            runtime, path, method, "200"
        )
